cd /tmp/claude-0/s/266864364856/scratchpad
(for m in tv1 split; do MODE=$m SIZE=640x360 node shot.js x ad/cap.js; done; JOB=0/1 MODE=hook SIZE=540x960 node shot.js x ad/cap.js) > ad/c0.log 2>&1 &
(MODE=tv2 SIZE=640x360 node shot.js x ad/cap.js; JOB=2/3 MODE=duel SIZE=540x960 node shot.js x ad/cap.js) > ad/c1.log 2>&1 &
(JOB=0/3 MODE=duel SIZE=540x960 node shot.js x ad/cap.js) > ad/c2.log 2>&1 &
(JOB=1/3 MODE=duel SIZE=540x960 node shot.js x ad/cap.js) > ad/c3.log 2>&1 &
wait; echo captures done; grep -h "over\|ERR" ad/c?.log
