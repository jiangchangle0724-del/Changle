# bash film.sh slip ballet ...: an outfit only her films have (night.py), or "person" (herself with every expression), finer than the page's, to ../film/fig/
set -e
cd "$(dirname "$0")"; B=$(python3 -c "from paths import BODY; print(BODY)"); S=$(python3 -c "from paths import SITE; print(SITE)"); mkdir -p ../film/fig
for n in "$@"; do
  if [ $n = person ]; then FILM=1 python3 person.py; f=film; T='{"face":16000,"back":4200,"teeth":2600,"hair":16000,"lash":2160}'; else python3 night.py $n; f=$n; T='{"body":40000,"hands":20000,"dress":30000,"net":30000,"netL":30000,"netR":30000,"sleeveL":12000,"sleeveR":12000,"bootL":12000,"bootR":12000,"shorts":12000}'; fi
  (cd "$S" && npx tsx scripts/dj-dancer/settle.mts "$B/web/$f.json" && npx tsx scripts/dj-dancer/pack.mts "$B/web/$f" "scripts/dj-dancer/film/fig/$n.fig.gz" "$T")
done
