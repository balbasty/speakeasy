cd SCRATCH/sounds; export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
M=../trial/models/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/onnx/model_quantized.onnx; L=REPO/scripts/sounds/listen.ts
for v in aru_06 bf_isabella bm_lewis vctk_p226 vctk_p232; do node $L --in okwav4/$v --out lpc4/$1/$v --model $M --ort REPO --change $1; done; echo DONE3 $1
