cd SCRATCH/sounds; export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
M=../trial/models/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/onnx/model_quantized.onnx; L=REPO/scripts/sounds/listen.ts
for f in $(cd wav4; find . -name '*~.wav'); do mkdir -p okwav4/$(dirname $f); ln -sf $PWD/wav4/$f okwav4/$f; done
for c in echo noise; do for v in $(ls okwav4); do node $L --in okwav4/$v --out lpc4/$c/$v --model $M --ort REPO --change $c; done; done; echo DONE2
