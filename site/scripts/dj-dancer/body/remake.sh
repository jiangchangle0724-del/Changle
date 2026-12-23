# bash remake.sh [hair]: her face (or, with "hair", only her hair) changed: everything that follows from it, to the page's files
set -e
cd "$(dirname "$0")"; B=$(python3 -c "from paths import BODY; print(BODY)"); H=$(python3 -c "from paths import HEAD; print(HEAD)"); P=$(python3 -c "from paths import HEADPY; print(HEADPY)")
export HEAD_WORK="$H"
[ "$1" = hair ] || python3 makeup.py
python3 "$P/export.py" | tail -1 | cut -c1-120
python3 hair/cards.py
# (her hair's shade on her skin goes into her head's file: written, then packed again)
cp "$B/web/hair_ao.npy" "$H/hair_ao.npy"
python3 "$P/export.py" > /dev/null
python3 pics.py | tail -1
bash make.sh person | grep "fig.gz\|lie"
