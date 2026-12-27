cd SCRATCH/sounds; R=REPO/scripts/sounds; M=../trial/models/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/onnx/model_quantized.onnx
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
T(){ echo "== speak $* $(date +%T)"; venv/bin/python -W ignore $R/speak.py --out wav --kokoro kokoro --piper piper --set "$@"; }
L(){ echo "== listen $* $(date +%T)"; I=$1; O=$2; shift 2; node $R/listen.ts --in $I --out $O --model $M --ort REPO "$@"; }
while pgrep -f "sounds/listen.ts --in wav/alone" >/dev/null; do sleep 3; done
T sentences; L wav/sentences lp/sentences
L real/so762 lpr/so762 --whole
for c in echo noise phone; do L wav/alone lpc --change $c --only bf_emma,cori,aru_03; done
T lists; L wav/lists lp/lists
T french --words ship,sheep,sit,seat,fill,feel,full,fool,pull,pool,hat,hut,cat,cut,bad,bed,walk,work,think,sink,then,zen,three,tree,mouth,mouse,hear,ear,hold,old,heat,eat,chip,thin,thing,worked,ask,asks,play,played,need,needed; L wav/french lp/french
T carrier --words ship,sheep,sit,seat,fill,feel,full,fool,pull,pool,hat,hut,cat,cut,bad,bed,walk,work,think,sink,then,zen,three,tree,mouth,mouse,hear,ear,hold,old,heat,eat,chip,thin,thing,worked,ask,asks,play,played,need,needed; L wav/carrier lp/carrier --only bf_emma,cori,aru
T speeds --words ship,sheep,sit,seat,fill,feel,full,fool,pull,pool,hat,hut,cat,cut,bad,bed,walk,work,think,sink,then,zen,three,tree,mouth,mouse,hear,ear,hold,old,heat,eat,chip,thin,thing,worked,ask,asks,play,played,need,needed; L wav/speeds lp/speeds --only bf_emma,cori,aru
venv/bin/python -W ignore $R/morph.py --wav wav/alone --out morph --voices bf_isabella,cori_0,aru_06,vctk_p226 --pairs ship-sheep,sit-seat,full-fool,hat-hut,walk-work,bad-bed,think-sink,boat-bought; L morph lpm
echo ALLDONE
