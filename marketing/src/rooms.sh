cd "$(dirname "$0")"; rm -rf r
for j in 0 1 2 3; do KIND=ABC RES=432,768,5 TH=1 nice -n 5 ../venv/bin/python shots.py $j 4 > r$j.log 2>&1 & done; wait; ls r | wc -l; grep -h "rror" r?.log | grep -v CUEW | head -3
