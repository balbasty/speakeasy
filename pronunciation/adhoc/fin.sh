cd SCRATCH/sounds; R=REPO/scripts/sounds
node $R/table.ts --rows syn.jsonl --checks checks.json --real wik.jsonl --quiet alone:short-u,alone:a-hat,alone:u-cup,alone:o-boat,alone:j-job,alone:th-this,phrase:a-hat,phrase:u-cup,phrase:o-boat,phrase:j-job --write > table.txt
for p in "" --phrase; do echo "MODE $p"; node $R/simulate.ts --rows syn.jsonl --checks checks.json --real realall.jsonl $p > sim$p.txt; done
