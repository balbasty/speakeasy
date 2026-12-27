cd SCRATCH/sounds; export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
M=../trial/models/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/onnx/model_quantized.onnx
P=(bf_alice,bf_emma,cori_0,aru_03,vctk_p225 bf_isabella,bf_lily,southern_english_female_0,vctk_p226,vctk_p228 bm_daniel,bm_fable,aru_01,vctk_p232 bm_george,bm_lewis,aru_06,vctk_p268)
job(){ # set voices sounds
 venv/bin/python -W ignore speak3.py wav3 $1 $2 && for v in ${1//,/ }; do node REPO/scripts/sounds/listen.ts --in wav3/$v --out lp3/$v --model $M --ort REPO; done; }
for p in ${P[@]}; do job $p th-think,th-this & done; wait; echo TH DONE
Q=(bf_emma,cori_0,vctk_p225 bf_isabella,vctk_p226 bm_daniel,aru_01,vctk_p232 bm_lewis,aru_06)
for p in ${Q[@]}; do job $p er-work,h-start,no-h,ch-chair,short-i,long-ee,short-u,ed-t,ed-d,s-end & done; wait; echo ALL DONE
