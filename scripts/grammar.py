import sys, json, re, functools
from pathlib import Path
import spacy, snowballstemmer
base=Path(sys.prefix)
nlp=spacy.load(base/'es_core_news_sm/es_core_news_sm-3.7.0',disable=['ner'])
stem=snowballstemmer.stemmer("spanish")
lex=json.loads((Path(__file__).resolve().parents[1]/'data/reader-data.js').read_text().split('=',1)[1].strip().rstrip(';'))
terms,forms=lex['terms'],lex['forms']
roots=set(forms.values())
families={}
for word,(pos,gloss) in terms.items():
    if word.isalpha() and len(word)>3:
        families.setdefault(stem.stemWord(word),[]).append(word)
@functools.lru_cache(1)
def models():
    import ctranslate2 as ct, sentencepiece as sp
    from sacremoses import MosesTokenizer,MosesDetokenizer
    from subword_nmt.apply_bpe import BPE
    a,b=[base/('translate-'+k+'-1_9') for k in ('es_en','en_zh')]
    with open(a/'bpe.model') as f:
        bpe=BPE(f)
    return (ct.Translator(str(a/'model'),intra_threads=3),ct.Translator(str(b/'model'),intra_threads=3),
            MosesTokenizer(lang='es'),MosesDetokenizer(lang='en'),bpe,sp.SentencePieceProcessor(model_file=str(b/'sentencepiece.model')))
@functools.lru_cache(128)
def translate(text):
    a,b,tok,det,bpe,sp=models()
    src=bpe.segment_tokens(tok.tokenize(text))
    def run(model,x):
        return model.translate_batch([x],beam_size=4,max_decoding_length=360,replace_unknowns=True)[0].hypotheses[0]
    en=det.detokenize(' '.join(run(a,src)).replace('@@ ','').split())
    return ''.join(run(b,sp.encode(en,out_type=str))).replace('▁',' ').strip()
roles=dict(nsubj='主语',csubj='主语从句',obj='直接宾语',iobj='间接宾语',obl='状语或介词补语',advmod='状语',advcl='状语从句',ccomp='宾语从句',xcomp='非限定补语',conj='并列成分',cc='并列连词',amod='定语',acl='名词修饰从句',nmod='名词修饰语',case='介词',det='限定语',mark='从句引导词',aux='助动词',cop='系动词',fixed='固定搭配',appos='同位语',expl='代词标记',ROOT='谓语核心',punct='标点',nummod='数量修饰语')
pos=dict(VERB='动词',AUX='助动词',NOUN='名词',PROPN='专有名词',ADJ='形容词',ADV='副词',DET='限定词',ADP='介词',PRON='代词',SCONJ='从属连词',CCONJ='并列连词',NUM='数词',INTJ='感叹词',PUNCT='标点')
def morph(t):
    d=t.morph.to_dict()
    if t.pos_ not in ('AUX','VERB'):
        return ' · '.join(filter(None,[{'Masc':'阳性','Fem':'阴性'}.get(d.get('Gender')),{'Sing':'单数','Plur':'复数'}.get(d.get('Number'))]))
    if d.get('VerbForm') in ('Inf','Ger','Part'):
        return dict(Inf='不定式',Ger='副动词',Part='分词')[d['VerbForm']]
    return ' · '.join(filter(None,[dict(Ind='陈述式',Sub='虚拟式',Imp='命令式',Cnd='条件式').get(d.get('Mood')),dict(Pres='现在时',Past='过去时',Imp='过去未完成时',Fut='将来时').get(d.get('Tense')),('第'+d['Person']+'人称'+dict(Sing='单数',Plur='复数').get(d.get('Number'),'')) if 'Person' in d else '']))
def parse(t):
    w=t.lower_
    dep=t.dep_.split(':')[0]
    role=roles.get(dep,t.dep_)
    if any(c.dep_=='cop' for c in t.children): role='表语' if dep=='ROOT' else role+' · 表语'
    if t.dep_=='acl:relcl':role='关系从句'
    if t.dep_=='nsubj:pass':role='被动句主语'
    if t.morph.get('Reflex')==['Yes']:role='自复或代词式标记'
    p=pos.get(t.pos_,t.pos_)
    lemma=t.lemma_.lower().split(' ')[0]
    tail=[]
    form=morph(t)
    for m in re.finditer(r'(?=(me|te|se|nos|os|les?|las?|los?)(las?|los?)?$)',w):
        v=w[:m.start()].translate(str.maketrans('áéíóú','aeiou'))
        imp={'di':'decir','haz':'hacer','da':'dar','pon':'poner','ten':'tener','ven':'venir','ve':'ir','sal':'salir','id':'ir','diga':'decir','digan':'decir'}
        root=imp.get(v,forms.get(v,v))
        if v.endswith('ir') and v[:-2]+'ír' in roots: v=v[:-2]+'ír'
        if v.endswith(('ar','er','ir','ír')) and len(v)>=3:
            root=v
            typ='不定式'
        elif v.endswith(('ando','iendo','yendo')) and root!=v:typ='副动词'
        elif v in imp or (root!=v and t.pos_=='VERB' and ('á' in w or 'é' in w or 'í' in w) and v.endswith(('a','e','en','an','ad','ed','id'))):typ='命令式'
        else:continue
        if root not in roots and root not in terms and root!=lemma:continue
        if not root.endswith(('ar','er','ir','ír')):continue
        p,lemma,form,tail='动词',root,typ,[g for g in m.groups() if g]
        break
    if not tail and t.pos_ in ('VERB','AUX'):
        tail=[c.lower_ for c in sorted(t.children,key=lambda c:c.i) if c.lower_ in ('me','te','se','nos','os','lo','los','la','las','le','les') and c.pos_=='PRON']
    return dict(w=t.text,l=lemma,p=p,f=form,r=role,h=t.head.text if t.head!=t else '',i=t.idx,a=tail)
def analyze(q):
    doc=nlp(q['text'])
    ts=[parse(t) for t in doc if not t.is_space and not t.is_punct]
    if 'at' in q:
        t=next((x for x in ts if x['i']<=q['at']<x['i']+len(x['w'])),None)
        if not t:return {}
        w=t['w'].lower()
        key=t['l'] if t['l'] in terms or t['a'] else forms.get(w,w)
        st=stem.stemWord(key)
        similar=[x for x in families.get(st,[]) if x not in (w,key) and len(st)>=4]
        return dict(token=t,stem=st if len(st)>=4 else '',family=similar[:6],zh=translate(w) if key not in terms and w not in terms and len(w)>3 else '')
    sentences=[s.text.strip() for s in doc.sents if s.text.strip()]
    groups=[]
    for sent in doc.sents:
        for tok in sent:
            if tok.is_punct or tok.is_space:continue
            owner=tok
            if owner.dep_=='advmod' and owner.head.pos_=='ADJ':owner=owner.head
            while owner.head!=owner and owner.dep_.split(':')[0] not in ('nsubj','csubj','obj','iobj','advcl','ccomp','xcomp','obl','acl','cop','mark','advmod'):
                owner=owner.head
            if groups and groups[-1]['id']==owner.i:
                groups[-1]['text']+=' '+tok.text
            else:
                label=parse(owner)['r']
                if owner.lower_=='qué' and any(c.lower_=='por' for c in owner.children):label='原因状语'
                if owner.lower_=='si' and owner.dep_=='mark':label='条件引导词'
                if owner.dep_=='csubj' and parse(owner)['f']=='不定式':label='不定式主语'
                groups.append(dict(id=owner.i,text=tok.text,r=label))
    return dict(tokens=ts,groups=groups,zh=' '.join(translate(s) for s in sentences))
for line in sys.stdin:
    try:
        print(json.dumps(analyze(json.loads(line))),flush=True)
    except Exception as exc:
        print(type(exc).__name__,file=sys.stderr)
        print('{"error":true}',flush=True)
