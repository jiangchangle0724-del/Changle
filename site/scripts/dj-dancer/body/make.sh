# bash make.sh party [person] ...: an outfit (outfits.py says which there are), and herself, from nothing to the page's files
set -e
cd "$(dirname "$0")"; B=$(python3 -c "from paths import BODY; print(BODY)"); S=$(python3 -c "from paths import SITE; print(SITE)")
[ -f "$B/fit.npz" ] || python3 fit.py
for n in "$@"; do
  T='{"body":8600,"hands":4400,"dress":8000,"top":8000,"soleL":760,"soleR":760,"belt":1100,"collar":1200,"ctop":900,"cbot":900,"veil":4200,"pipe0":2000}'
  # (this one has the most sheets of cloth and a spray of jewels: less of what they cover)
  [ $n = cloud ] && T='{"body":4300,"hands":4400,"dress":3900,"veil":2400,"soleL":500,"soleR":500,"belt":700}'
  if [ $n = person ]; then python3 person.py; T='{"face":7000,"back":2600,"teeth":1600,"hair":16000,"lash":1400}'; else python3 outfits.py $n; fi
  (cd "$S" && npx tsx scripts/dj-dancer/settle.mts "$B/web/$n.json" && npx tsx scripts/dj-dancer/pack.mts "$B/web/$n" "public/models/dancer/fig/$n.fig.gz" "$T")
done
