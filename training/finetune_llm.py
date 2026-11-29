"""Optional genuine LoRA SFT recipe. Not run/trained in the distributed release.
Default --check validates examples only. --train is explicit; no private chats are used.
Requires locally available Hugging Face weights, transformers, datasets, peft, trl, torch.
Ollama's quantized blobs are inference files, not a Hugging Face training checkpoint.
"""
import argparse, json, importlib.util
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--train',action='store_true')
    p.add_argument('--check',action='store_true')
    p.add_argument('--base-model',default='Qwen/Qwen2.5-3B-Instruct')
    p.add_argument('--allow-download',action='store_true')
    p.add_argument('--allow-cpu',action='store_true')
    p.add_argument('--output',type=Path,default=ROOT/'training/output/llm-lora')
    args=p.parse_args()
    rows=[json.loads(x) for x in (ROOT/'training/data/conversation_examples.jsonl').read_text(encoding='utf-8').splitlines() if x.strip()]
    for row in rows:
        assert row['synthetic'] is True and row['source']=='knowledge/conversation-guide.json'
        assert [m['role'] for m in row['messages']]==['system','user','assistant']
        assert all(isinstance(m['content'],str) and m['content'].strip() for m in row['messages'])
    missing=[m for m in ['torch','transformers','datasets','peft','trl'] if importlib.util.find_spec(m) is None]
    print(json.dumps({'examples_validated':len(rows),'llm_training_performed':False,'missing_training_dependencies':missing},indent=2))
    if not args.train:return
    if missing:raise SystemExit('Install the documented optional training dependencies in a separate Python environment before training.')
    import torch
    if not torch.cuda.is_available() and not args.allow_cpu:
        raise SystemExit('No CUDA GPU found. Training is not started. CPU training needs explicit --allow-cpu and enough RAM; it is not recommended on an 8 GB machine.')
    from transformers import AutoModelForCausalLM,AutoTokenizer
    from datasets import Dataset
    from peft import LoraConfig
    from trl import SFTConfig,SFTTrainer
    if args.output.exists() and any(args.output.iterdir()):raise SystemExit('Output directory is non-empty; refusing to overwrite a prior checkpoint.')
    # Different language versions of one example always stay in the same train/eval split.
    train=[r for r in rows if int(r['id'].split('-')[1])%5]
    evaluation=[r for r in rows if not int(r['id'].split('-')[1])%5]
    tokenizer=AutoTokenizer.from_pretrained(args.base_model,local_files_only=not args.allow_download,trust_remote_code=False)
    if tokenizer.pad_token is None:tokenizer.pad_token=tokenizer.eos_token
    dtype=torch.bfloat16 if torch.cuda.is_available() and torch.cuda.is_bf16_supported() else torch.float32
    model=AutoModelForCausalLM.from_pretrained(args.base_model,local_files_only=not args.allow_download,torch_dtype=dtype,trust_remote_code=False)
    config=SFTConfig(output_dir=str(args.output),num_train_epochs=2,per_device_train_batch_size=1,gradient_accumulation_steps=8,learning_rate=1e-4,max_length=768,logging_steps=5,save_strategy='epoch',eval_strategy='epoch',report_to='none',seed=315,bf16=dtype==torch.bfloat16,gradient_checkpointing=True)
    adapter=LoraConfig(r=8,lora_alpha=16,lora_dropout=.05,bias='none',task_type='CAUSAL_LM',target_modules=['q_proj','k_proj','v_proj','o_proj'])
    trainer=SFTTrainer(model=model,args=config,processing_class=tokenizer,peft_config=adapter,train_dataset=Dataset.from_list([{'messages':r['messages']} for r in train]),eval_dataset=Dataset.from_list([{'messages':r['messages']} for r in evaluation]))
    trainer.train();metrics=trainer.evaluate();trainer.save_model(str(args.output));tokenizer.save_pretrained(str(args.output))
    (args.output/'training-report.json').write_text(json.dumps({'llm_training_performed':True,'base_model':args.base_model,'train':len(train),'evaluation':len(evaluation),'metrics':metrics,'warning':'Synthetic training and evaluation loss do not establish grounded answer quality. Test real conversations before deploying.'},indent=2)+'\n')
    print('LoRA training completed. Validate responses and use the documented compatible inference export; production was not switched automatically.')
if __name__=='__main__':main()
