from __future__ import annotations

import io
import math
import re
from typing import Any

import numpy as np
import pandas as pd
from docx import Document as DocxDocument
from pypdf import PdfReader
from sklearn.cluster import KMeans
from sklearn.ensemble import IsolationForest
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LinearRegression
from sklearn.preprocessing import StandardScaler

from models import ChartPoint, DatasetProfilePayload


def _to_numeric_series(series: pd.Series) -> pd.Series:
    if pd.api.types.is_numeric_dtype(series):
        return pd.to_numeric(series, errors="coerce")
    cleaned = (
        series.astype(str)
        .str.replace(r"[$€£¥,\s]", "", regex=True)
        .replace("", np.nan)
    )
    return pd.to_numeric(cleaned, errors="coerce")


def build_dataframe(profile: DatasetProfilePayload | None) -> pd.DataFrame:
    if not profile or not profile.records:
        return pd.DataFrame()
    return pd.DataFrame(profile.records)


def identify_columns(df: pd.DataFrame) -> dict[str, list[str]]:
    numeric_cols: list[str] = []
    categorical_cols: list[str] = []
    text_cols: list[str] = []
    date_cols: list[str] = []

    for col in df.columns:
        col_str = str(col)
        if re.search(r"date|time|month|week|day|created|updated|period", col_str, re.I):
            date_cols.append(col_str)
        num = _to_numeric_series(df[col])
        non_null_ratio = num.notna().mean() if len(df) > 0 else 0.0
        if non_null_ratio >= 0.7 and num.notna().sum() >= 2:
            numeric_cols.append(col_str)
        else:
            nunique = df[col].astype(str).nunique()
            avg_len = df[col].astype(str).str.len().mean() if len(df) > 0 else 0
            if 1 < nunique <= 30 and avg_len < 40:
                categorical_cols.append(col_str)
            elif avg_len >= 20:
                text_cols.append(col_str)

    return {
        "numeric": numeric_cols,
        "categorical": categorical_cols,
        "text": text_cols,
        "date": date_cols,
    }


def pick_primary_metric(numeric_cols: list[str]) -> str | None:
    priority = re.compile(
        r"rev|amount|total|price|spend|cost|profit|value|sales|salary|rating|score|margin|budget",
        re.I,
    )
    for c in numeric_cols:
        if priority.search(c):
            return c
    return numeric_cols[0] if numeric_cols else None


def pick_primary_category(categorical_cols: list[str]) -> str | None:
    priority = re.compile(
        r"channel|category|supplier|vendor|department|region|status|type|product|segment|tier",
        re.I,
    )
    for c in categorical_cols:
        if priority.search(c):
            return c
    return categorical_cols[0] if categorical_cols else None


def run_time_series_forecast(df: pd.DataFrame, target_col: str, periods: int = 3) -> dict[str, Any]:
    vals = _to_numeric_series(df[target_col]).dropna().values
    if len(vals) < 3:
        mean_val = float(np.mean(vals)) if len(vals) > 0 else 0.0
        return {
            "method": "baseline-mean",
            "slope": 0.0,
            "r2": 0.0,
            "historical_mean": round(mean_val, 2),
            "forecasts": [round(mean_val, 2) for _ in range(periods)],
            "trend_pct": 0.0,
        }

    x = np.arange(len(vals)).reshape(-1, 1)
    model = LinearRegression()
    model.fit(x, vals)
    future_x = np.arange(len(vals), len(vals) + periods).reshape(-1, 1)
    preds = model.predict(future_x)
    r2 = float(model.score(x, vals)) if np.std(vals) > 0 else 1.0
    baseline = float(np.mean(vals)) if abs(float(np.mean(vals))) > 1e-6 else 1.0
    trend_pct = (float(model.coef_[0]) / abs(baseline)) * 100.0

    return {
        "method": "scikit-learn LinearRegression",
        "slope": round(float(model.coef_[0]), 4),
        "r2": round(max(0.0, min(1.0, r2)), 3),
        "historical_mean": round(float(np.mean(vals)), 2),
        "forecasts": [round(float(max(0.0, p)), 2) for p in preds],
        "trend_pct": round(trend_pct, 2),
    }


def run_anomaly_detection(df: pd.DataFrame, numeric_cols: list[str]) -> dict[str, Any]:
    if df.empty or not numeric_cols:
        return {"anomaly_count": 0, "anomaly_rate_pct": 0.0, "flagged_indices": [], "method": "none"}

    use_cols = numeric_cols[:5]
    mat = pd.DataFrame({c: _to_numeric_series(df[c]) for c in use_cols})
    mat = mat.fillna(mat.median(numeric_only=True)).fillna(0.0)

    if len(mat) < 6:
        # Small sample fallback using z-score
        primary = mat[use_cols[0]].values
        std = float(np.std(primary))
        if std < 1e-9:
            return {"anomaly_count": 0, "anomaly_rate_pct": 0.0, "flagged_indices": [], "method": "z-score"}
        z = np.abs((primary - np.mean(primary)) / std)
        idx = [int(i) for i in np.where(z > 1.8)[0]]
        return {
            "anomaly_count": len(idx),
            "anomaly_rate_pct": round((len(idx) / len(mat)) * 100, 1),
            "flagged_indices": idx[:10],
            "method": "z-score",
        }

    contamination = min(0.2, max(0.05, 2.0 / len(mat)))
    iso = IsolationForest(contamination=contamination, random_state=42)
    labels = iso.fit_predict(mat.values)
    flagged = [int(i) for i in np.where(labels == -1)[0]]
    return {
        "anomaly_count": len(flagged),
        "anomaly_rate_pct": round((len(flagged) / len(mat)) * 100, 1),
        "flagged_indices": flagged[:10],
        "method": "scikit-learn IsolationForest",
    }


def run_segmentation_clustering(df: pd.DataFrame, numeric_cols: list[str], k: int = 3) -> dict[str, Any]:
    if df.empty or len(numeric_cols) == 0 or len(df) < 4:
        return {"clusters": [], "method": "insufficient-rows"}

    use_cols = numeric_cols[:4]
    mat = pd.DataFrame({c: _to_numeric_series(df[c]) for c in use_cols})
    mat = mat.fillna(mat.median(numeric_only=True)).fillna(0.0)
    n_clusters = min(k, max(2, len(mat) // 2))

    scaled = StandardScaler().fit_transform(mat.values)
    km = KMeans(n_clusters=n_clusters, n_init=10, random_state=42)
    labels = km.fit_predict(scaled)

    primary = use_cols[0]
    clusters = []
    for c_id in range(n_clusters):
        subset = mat.loc[labels == c_id, primary]
        clusters.append(
            {
                "cluster": f"Segment {c_id + 1}",
                "count": int((labels == c_id).sum()),
                "mean_primary": round(float(subset.mean()), 2) if len(subset) > 0 else 0.0,
            }
        )
    clusters.sort(key=lambda x: x["mean_primary"], reverse=True)
    return {"clusters": clusters, "primary_col": primary, "method": "scikit-learn KMeans"}


def run_nlp_text_analysis(df: pd.DataFrame, text_cols: list[str]) -> dict[str, Any]:
    if df.empty or not text_cols:
        return {"top_terms": [], "sentiment_score": 0.0, "positive_pct": 0.0, "negative_pct": 0.0}

    texts = df[text_cols[0]].dropna().astype(str).tolist()
    texts = [t for t in texts if len(t.strip()) > 2]
    if not texts:
        return {"top_terms": [], "sentiment_score": 0.0, "positive_pct": 0.0, "negative_pct": 0.0}

    top_terms: list[str] = []
    try:
        vec = TfidfVectorizer(stop_words="english", max_features=8)
        mat = vec.fit_transform(texts)
        scores = np.asarray(mat.sum(axis=0)).ravel()
        terms = vec.get_feature_names_out()
        order = np.argsort(scores)[::-1]
        top_terms = [str(terms[i]) for i in order[:6]]
    except ValueError:
        top_terms = []

    pos_words = {"good", "great", "excellent", "fast", "love", "smooth", "helpful", "clean", "best", "happy", "resolved"}
    neg_words = {"bad", "slow", "delay", "broken", "refund", "complaint", "issue", "error", "poor", "cancel", "late", "risk"}
    pos_count = 0
    neg_count = 0
    for t in texts:
        tokens = set(re.findall(r"[a-z]+", t.lower()))
        p = len(tokens & pos_words)
        n = len(tokens & neg_words)
        if p > n:
            pos_count += 1
        elif n > p:
            neg_count += 1

    total = max(1, len(texts))
    sentiment = round((pos_count - neg_count) / total, 2)
    return {
        "top_terms": top_terms,
        "sentiment_score": sentiment,
        "positive_pct": round((pos_count / total) * 100, 1),
        "negative_pct": round((neg_count / total) * 100, 1),
    }


def compute_category_breakdown(
    df: pd.DataFrame,
    cat_col: str | None,
    metric_col: str | None,
) -> list[ChartPoint]:
    if df.empty or not cat_col:
        return []
    if metric_col:
        tmp = pd.DataFrame(
            {
                "cat": df[cat_col].fillna("Unknown").astype(str).str.strip().replace("", "Unknown"),
                "val": _to_numeric_series(df[metric_col]).fillna(0.0),
            }
        )
        grouped = tmp.groupby("cat", as_index=False)["val"].sum().sort_values("val", ascending=False).head(6)
        return [ChartPoint(label=str(row["cat"]), value=round(float(row["val"]), 2)) for _, row in grouped.iterrows()]

    counts = (
        df[cat_col]
        .fillna("Unknown")
        .astype(str)
        .str.strip()
        .replace("", "Unknown")
        .value_counts()
        .head(6)
    )
    return [ChartPoint(label=str(k), value=float(v)) for k, v in counts.items()]


def extract_pdf_or_docx(file_bytes: bytes, filename: str) -> dict[str, Any]:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    rows: list[dict[str, Any]] = []
    headers: list[str] = []

    if ext == "pdf":
        reader = PdfReader(io.BytesIO(file_bytes))
        headers = ["page", "char_count", "word_count", "extracted_text"]
        for idx, page in enumerate(reader.pages[:40], start=1):
            text = (page.extract_text() or "").strip()
            clean = re.sub(r"\s+", " ", text)
            rows.append(
                {
                    "page": idx,
                    "char_count": len(clean),
                    "word_count": len(clean.split()) if clean else 0,
                    "extracted_text": clean[:500] if clean else "(No extractable text on page)",
                }
            )
    elif ext == "docx":
        doc = DocxDocument(io.BytesIO(file_bytes))
        if doc.tables and len(doc.tables[0].rows) >= 2:
            table = doc.tables[0]
            raw_headers = [c.text.strip() or f"col_{i+1}" for i, c in enumerate(table.rows[0].cells)]
            headers = raw_headers
            for r in table.rows[1:501]:
                rec: dict[str, Any] = {}
                for i, h in enumerate(headers):
                    val = r.cells[i].text.strip() if i < len(r.cells) else ""
                    try:
                        rec[h] = float(val.replace(",", "")) if re.match(r"^-?\d[\d,]*(\.\d+)?$", val) else val
                    except ValueError:
                        rec[h] = val
                rows.append(rec)
        else:
            headers = ["section_index", "style", "word_count", "paragraph_text"]
            for idx, para in enumerate(doc.paragraphs, start=1):
                txt = para.text.strip()
                if txt:
                    rows.append(
                        {
                            "section_index": idx,
                            "style": para.style.name if para.style else "Normal",
                            "word_count": len(txt.split()),
                            "paragraph_text": txt[:500],
                        }
                    )
    else:
        raise ValueError(f"Unsupported document extension for /parse-document: {ext}")

    if not rows:
        headers = ["document_name", "format", "status", "extracted_text"]
        rows = [
            {
                "document_name": filename,
                "format": ext.upper(),
                "status": "Empty text stream",
                "extracted_text": "No readable paragraphs or tables found.",
            }
        ]

    return {
        "fileName": filename,
        "fileType": ext.upper(),
        "headers": headers,
        "rows": rows,
        "rowCount": len(rows),
    }
