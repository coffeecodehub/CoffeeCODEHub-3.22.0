"""CPU training for a topic CLASSIFIER, not a generative LLM.
A fixed stratified holdout is never used when fitting the exported model.
Data: authored synthetic English, Roman Urdu and Urdu service questions only.
"""
import json, hashlib
from pathlib import Path
from datetime import datetime, timezone
import sklearn
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, f1_score, classification_report, confusion_matrix
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'training/data/dialogue_intents.jsonl'

def main():
    rows=[json.loads(s) for s in SOURCE.read_text(encoding='utf-8').splitlines() if s.strip()]
    for r in rows:
        if r['intent']=='design':r['intent']='uiux'
    seen=set()
    for row in rows:
        key=' '.join(row['text'].lower().split())
        if key in seen:raise ValueError('Duplicate training text: '+key)
        seen.add(key)
    tr,te=train_test_split(rows,test_size=.25,random_state=315,stratify=[r['intent'] for r in rows])
    vec=TfidfVectorizer(analyzer='char',ngram_range=(2,5),max_features=6000,sublinear_tf=True,norm='l2',lowercase=True)
    model=LogisticRegression(C=8,max_iter=900,class_weight='balanced',random_state=315)
    model.fit(vec.fit_transform([r['text'] for r in tr]),[r['intent'] for r in tr])
    predicted=model.predict(vec.transform([r['text'] for r in te]));truth=[r['intent'] for r in te]
    artifact={'type':'tfidf-char-ngram-logistic-regression','version':2,'model':'coffeecodehub-dialogue-intent-v2','description':'Topic classifier; not generative language model weights. Facts come from RAG, not from these labels.','created_at':datetime.now(timezone.utc).isoformat(),'training_examples':len(tr),'heldout_examples':len(te),'classes':list(model.classes_),'ngram_min':2,'ngram_max':5,'sublinear_tf':True,'vocabulary':vec.get_feature_names_out().tolist(),'idf':[round(float(v),8) for v in vec.idf_],'weights':[[round(float(v),8) for v in row] for row in model.coef_],'intercept':[round(float(v),8) for v in model.intercept_]}
    out=ROOT/'backend/models-ai/coffeecodehub-dialogue-intent-v2.json'
    out.write_text(json.dumps(artifact,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    report={'sklearn_version':sklearn.__version__,'dataset_sha256':hashlib.sha256(SOURCE.read_bytes()).hexdigest(),'model_sha256':hashlib.sha256(out.read_bytes()).hexdigest(),'method':'Single fixed stratified 25% holdout, seed 315. Exported model fitted on TRAIN split only; no refit on heldout data.','limitations':'Synthetic same-domain examples, NOT real visitor accuracy, not LLM evaluation, no claim of fluent or factual generation. Related paraphrases across splits can inflate this estimate.','total_examples':len(rows),'training_examples':len(tr),'heldout_examples':len(te),'classes':list(model.classes_),'holdout_accuracy':float(accuracy_score(truth,predicted)),'holdout_macro_f1':float(f1_score(truth,predicted,average='macro')),'per_class':classification_report(truth,predicted,output_dict=True,zero_division=0),'predictions':[{'text':r['text'],'expected':r['intent'],'predicted':str(p)} for r,p in zip(te,predicted)]}
    (ROOT/'training/dialogue-intent-evaluation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    (ROOT/'training/data/dialogue-split.json').write_text(json.dumps({'train_groups':[r['group'] for r in tr],'test_groups':[r['group'] for r in te]},indent=2)+'\n')
    print(json.dumps({k:report[k] for k in ['total_examples','training_examples','heldout_examples','holdout_accuracy','holdout_macro_f1','classes']},ensure_ascii=False,indent=2))
if __name__=='__main__':main()
