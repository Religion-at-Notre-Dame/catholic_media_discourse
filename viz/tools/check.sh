#!/usr/bin/env bash
# One-shot classroom site check: regenerate findings snapshot + verify.
set -euo pipefail
cd "$(dirname "$0")"
echo "== build findings-data =="
python3 build_findings_data.py
echo "== build triage-data =="
python3 build_triage_data.py
echo "== build figures-data =="
python3 build_figures_data.py
echo "== export lexicon CSV =="
python3 export_lexicon_csv.py
echo "== export education taxonomies CSV =="
python3 export_education_taxonomies_csv.py
echo "== build i18n dictionaries =="
python3 i18n_build.py
echo "== verify site =="
python3 verify_site.py
echo "OK"
