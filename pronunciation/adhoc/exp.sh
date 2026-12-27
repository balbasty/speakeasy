cd SCRATCH/sounds; export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
M=../trial/models/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/onnx/model_quantized.onnx; L=REPO/scripts/sounds/listen.ts
mkdir -p okwav; for f in $(cd wav3; find . -name '*~.wav'); do mkdir -p okwav/$(dirname $f); ln -sf $PWD/wav3/$f okwav/$f; done
job(){ venv/bin/python -W ignore speak3.py wav4 $1 a-hat,u-cup,o-boat,j-job && for v in ${1//,/ }; do node $L --in wav4/$v --out lp4/$v --model $M --ort REPO; done; }
ch(){ for c in $1; do for v in $(ls okwav); do node $L --in okwav/$v --out lpc/$c/$v --model $M --ort REPO --change $c; done; done; }
job bf_emma,cori_0,vctk_p225,bf_isabella,vctk_p226 & job bm_daniel,aru_01,vctk_p232,bm_lewis,aru_06 & ch "echo noise" & wait; echo EXPDONE
