"""Train a SMALL CoffeeCODEHub-owned INTENT ROUTER, NOT a generative LLM.
Runs with CPU and scikit-learn; export TF-IDF+logistic weights as readable JSON for Node.
Training examples are synthetic service queries; never use private chats without permission.
"""
import json, math
from datetime import datetime, timezone
from pathlib import Path
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, f1_score, classification_report

ROOT=Path(__file__).resolve().parent.parent
INPUT=ROOT/'training/data/intent_examples.jsonl'
OUTPUT=ROOT/'backend/models-ai/coffeecodehub-intent-v1.json'
REPORT=ROOT/'training/intent-evaluation.json'


def main():
 rows=[json.loads(line) for line in INPUT.read_text(encoding='utf-8').splitlines() if line.strip()]
 texts=[r['text'] for r in rows]; y=[r['intent'] for r in rows]
 Xtr,Xte,ytr,yte=train_test_split(texts,y,test_size=0.24,random_state=21,stratify=y)
 def vectorizer():return TfidfVectorizer(analyzer='char',ngram_range=(2,4),max_features=3000,sublinear_tf=True,norm='l2',lowercase=True)
 def estimator():return LogisticRegression(C=7,max_iter=900,class_weight='balanced',random_state=21)
 vec=vectorizer(); A=vec.fit_transform(Xtr)
 model=estimator();model.fit(A,ytr)
 pred=model.predict(vec.transform(Xte))
 hold_acc=accuracy_score(yte,pred); hold_macro=f1_score(yte,pred,average='macro')
 # Retrain exported router on the entire training set; heldout metrics above are for the earlier model.
 finalvec=vectorizer();finalmat=finalvec.fit_transform(texts)
 final=estimator();final.fit(finalmat,y)
 features=finalvec.get_feature_names_out().tolist()
 artifact={
  'type':'tfidf-char-ngram-logistic-regression',
  'version':1,
  'description':'Trained intent CLASSIFIER for routing CoffeeCODEHub website questions; NOT a fine-tuned language model.',
  'created_at':datetime.now(timezone.utc).isoformat(),
  'source':'training/data/intent_examples.jsonl — synthetic authored public-service examples only',
  'training_examples':len(rows),'classes':list(map(str,final.classes_)),
  'ngram_min':2,'ngram_max':4,'sublinear_tf':True,'norm':'l2','lowercase':True,
  'vocabulary':features,
  'idf':[round(float(f),7) for f in finalvec.idf_],
  'weights':[[round(float(v),7) for v in row] for row in final.coef_],
  'intercept':[round(float(v),7) for v in final.intercept_],
 }
 OUTPUT.write_text(json.dumps(artifact,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
 report={
  'method':'Stratified 24% hold-out on authored synthetic examples, seed 21 (no real-user data).',
  'warning':'This is an intent router only. Synthetic heldout scores may overestimate real-world accuracy. It is not a fine-tuned LLM and does not guarantee answers or language coverage.',
  'samples':len(rows),'training':len(Xtr),'testing':len(Xte),
  'holdout_accuracy':round(float(hold_acc),4),'holdout_macro_f1':round(float(hold_macro),4),
  'classification_report':classification_report(yte,pred,output_dict=True,zero_division=0),
  'classes':list(map(str,final.classes_)),'features':len(features),
  'test_examples':[{'text':t,'label':truth,'prediction':guess} for t,truth,guess in zip(Xte,yte,pred)],
 }
 REPORT.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
 print('Trained CoffeeCODEHub intent router: examples',len(rows),'features',len(features),'classes',len(final.classes_));print('Holdout accuracy',report['holdout_accuracy'],'macro F1',report['holdout_macro_f1']);print('Model',OUTPUT)

if __name__=='__main__':main()
