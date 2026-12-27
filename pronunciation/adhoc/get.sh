cd SCRATCH/sounds
for v in aru/medium cori/high vctk/medium southern_english_female/low; do n=${v%/*}; q=${v#*/}; for x in onnx onnx.json; do [ -s piper/$n.$x ] || curl -sfL -o piper/$n.$x "https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_GB/$n/$q/en_GB-$n-$q.$x" || echo fail $n $q $x; done; done
B=https://huggingface.co/datasets
curl -sfL -o dl/so762/test.parquet $B/mispeech/speechocean762/resolve/main/data/test-00000-of-00001.parquet
curl -sfL -o dl/so762/train.parquet $B/mispeech/speechocean762/resolve/main/data/train-00000-of-00001.parquet
for f in validation-00000-of-00001 test-00000-of-00003 test-00001-of-00003 test-00002-of-00003 train-00000-of-00003 train-00001-of-00003 train-00002-of-00003; do curl -sfL -o dl/edacc/$f.parquet $B/changelinglab/edacc-l1cls/resolve/main/data/$f.parquet || echo fail $f; done
echo done
