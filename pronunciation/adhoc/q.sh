cd SCRATCH/sounds; R=REPO/scripts/sounds; M=../trial/models/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/onnx/model_quantized.onnx
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
T(){ echo "== speak $1 $(date +%T)"; venv/bin/python -W ignore $R/speak.py --out wav --kokoro kokoro --piper piper --set $1; }
L(){ echo "== listen $* $(date +%T)"; I=$1; O=$2; shift 2; node $R/listen.ts --in $I --out $O --model $M --ort REPO "$@"; }
T alone
L wav/alone lp/alone --only bf_emma,bm_george,cori,southern,aru_03,vctk_p226
venv/bin/python -I -W ignore -c "import runpy,sys; sys.argv=['x','--wav','wav/alone','--out','checks.json']; runpy.run_path('$R/acoustics.py')" > checks.log 2>&1
L real/wiktionary lpr/wiktionary
L real/edacc-french lpr/edacc-french --whole
L real/edacc-southe lpr/edacc-southe --whole
L wav/alone lp/alone
T sentences; L wav/sentences lp/sentences
T lists; L wav/lists lp/lists
L real/so762 lpr/so762 --whole
for c in echo noise phone; do L wav/alone lpc --change $c --only bf_emma,cori,aru_03; done
T french; L wav/french lp/french
T carrier; L wav/carrier lp/carrier
T speeds; L wav/speeds lp/speeds
echo ALLDONE
