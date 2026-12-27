cd SCRATCH/sounds; R=REPO/scripts/sounds; M=../trial/models/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/onnx/model_quantized.onnx
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
L(){ node $R/listen.ts --in $1 --out $2 --model $M --ort REPO $3 $4 $5 $6; }
venv/bin/python -W ignore $R/speak.py --out wav --kokoro kokoro --piper piper && L wav lp
echo stage1 done
