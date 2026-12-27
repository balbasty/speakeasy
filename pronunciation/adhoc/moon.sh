cd SCRATCH/sounds; P=$(pgrep -f "sounds/speak.py|sounds/listen.ts" | head -1); kill -STOP $P
for s in tiny base; do for l in exam edacc-southe edacc-french; do node REPO/scripts/sounds/transcribe.ts --list $l.json --models ../trial/models --size $s --ort REPO > moon-$s-$l.jsonl 2>> moon.log; done; done
kill -CONT $P; echo moon done >> moon.log
