import sys,math; sys.path.insert(0,'src')
from mh import *
import numpy as np, bmesh
from mathutils import Vector as V, Matrix as M, Quaternion as Q
from mathutils.bvhtree import BVHTree
WHO=sys.argv[sys.argv.index('--')+1]
TD=os.path.join(SP,'blu/extensions/user_default/mpfb/data/targets')
MX='mixamorig:'
def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    addon_utils.enable('bl_ext.user_default.mpfb',default_set=True)
def tgt(b,t,w):
    p=os.path.join(TD,t+'.target.gz')
    if not os.path.exists(p): raise Exception('no target '+t)
    TargetService.load_target(b,p,weight=w,name=t.split('/')[-1])
def both(d):
    o={}
    for k,w in d.items():
        if '#' in k: o[k.replace('#','l')]=w;o[k.replace('#','r')]=w
        elif '@' in k: o[k.replace('@','left')]=w;o[k.replace('@','right')]=w
        else:o[k]=w
    return o
U='expression/units/caucasian/'
def inflate(b,k):
    if k<=0: return
    b.shape_key_add(name='zz_cur',from_mix=True);kb=b.data.shape_keys.key_blocks
    n=len(b.data.vertices);c=np.empty(n*3,'f');kb['zz_cur'].data.foreach_get('co',c);c=c.reshape(-1,3).astype(float)
    b.shape_key_remove(kb['zz_cur'])
    gi={g.name:g.index for g in b.vertex_groups};inv={v:u for u,v in gi.items()};acc={}
    for v in b.data.vertices:
        for g in v.groups:
            nm=inv[g.group]
            if nm.startswith('joint-'): acc.setdefault(nm[6:],[]).append(v.index)
    J={a:c[i].mean(0) for a,i in acc.items()}
    hip=(J['l-upper-leg']+J['r-upper-leg'])/2;nk=J['neck'];sp=lambda t:hip+(nk-hip)*t
    D=np.zeros_like(c);Wt=np.full(n,1e-6)
    segs=[(sp(-.12),sp(.12),.62,.80,.24),(sp(.12),sp(.42),.80,.86,.24),(sp(.42),sp(.75),.80,.40,.22),(sp(.75),sp(1.0),.40,.22,.16),(nk,J['head'],.30,.20,.10),(J['head'],J['head-2'],.13,.0,.13)]
    for q in 'lr':
        segs+=[(J[q+'-shoulder'],J[q+'-elbow'],.50,.48,.09),(J[q+'-elbow'],J[q+'-hand'],.42,.10,.07),(J[q+'-hand'],J[q+'-hand-3'],.10,.08,.08),(J[q+'-hand-3'],J[q+'-finger-3-4'],.04,.03,.1),(J[q+'-upper-leg'],J[q+'-knee'],.58,.40,.12),(J[q+'-knee'],J[q+'-ankle'],.36,.12,.08),(J[q+'-ankle'],J[q+'-foot-2'],.06,.03,.1)]
    for a,e,fa,fb,rad in segs:
        d=e-a;t=np.clip(((c-a)@d)/(d@d),0,1);o=c-(a+t[:,None]*d);dist=np.linalg.norm(o,axis=1)
        w=np.exp(-(dist/rad)**2*1.6)+1e-9;f=fa+(fb-fa)*t
        D+=o*(f*w)[:,None];Wt+=w
    D/=Wt[:,None]
    # belly forward + hang
    z=(c[:,2]-hip[2])/(nk[2]-hip[2]);bel=np.exp(-((z-.26)/.24)**2)*np.clip(-(c[:,1]-hip[1])/.14,0,1)*np.clip(1-np.abs(c[:,0])/.26,0,1)
    D[:,1]-=bel*.10;D[:,2]-=bel*.015
    kb=b.data.shape_keys.key_blocks;bs=np.empty(n*3,'f');kb[0].data.foreach_get('co',bs)
    s=b.shape_key_add(name='inflate',from_mix=False);s.data.foreach_set('co',(bs.reshape(-1,3)+D*k).astype('f').ravel());s.value=1
def human(macro,extra,expr,assets,inf=0):
    b=HumanService.create_human(macro_detail_dict=macro)
    for k,w in both(extra).items(): tgt(b,k,w)
    for k,w in both(expr).items(): tgt(b,U+k,w)
    inflate(b,inf)
    r=HumanService.add_builtin_rig(b,'mixamo')
    G={g.index for g in b.vertex_groups if g.name.startswith(MX)};has=[any(g.group in G and g.weight>.004 for g in v.groups) for v in b.data.vertices]
    nb=[[] for _ in has]
    for e in b.data.edges:
        i,j=e.vertices;nb[i].append(j);nb[j].append(i)
    miss=[i for i,h in enumerate(has) if not h];print('unweighted',len(miss))
    nm={g.index:g for g in b.vertex_groups};gn={g.name:g for g in b.vertex_groups}
    # fingers: weight every hand vertex by distance to the finger bones
    co=b.data.shape_keys and None
    dg=bpy.context.evaluated_depsgraph_get();ms=[m for m in b.modifiers if m.type=='MASK'];[setattr(m,'show_viewport',False) for m in ms];bpy.context.view_layer.update()
    e_=b.evaluated_get(bpy.context.evaluated_depsgraph_get());pc=[b.matrix_world@v.co for v in e_.to_mesh().vertices];[setattr(m,'show_viewport',True) for m in ms];bpy.context.view_layer.update()
    for sd in('Left','Right'):
        H=r.data.bones[MX+sd+'Hand'];hh=r.matrix_world@H.head_local;hd_=(r.matrix_world@r.data.bones[MX+sd+'HandMiddle1'].head_local-hh);ln=hd_.length;hd_.normalize()
        seg=[]
        for f in('Thumb','Index','Middle','Ring','Pinky'):
            for i in(1,2,3):
                bo=r.data.bones[f'{MX}{sd}Hand{f}{i}'];p0=r.matrix_world@bo.head_local
                nx=r.data.bones.get(f'{MX}{sd}Hand{f}{i+1}');p1=r.matrix_world@(nx.head_local if nx else bo.tail_local);seg.append((bo.name,f,i,p0,p1))
        for i,p in enumerate(pc):
            if (p.x>0)!=(sd=='Left') or (p-hh).length>ln*3.2: continue
            t=(p-hh).dot(hd_)/ln
            best=[]
            for n_,f,k,p0,p1 in seg:
                d=p1-p0;u=max(0,min(1,(p-p0).dot(d)/d.length_squared));best.append(((p-(p0+d*u)).length,n_,f,k,(p-p0).dot(d.normalized())/d.length))
            best.sort();d0,n_,f,k,u=best[0]
            if t<(.45 if f=='Thumb' else .93) or (k==1 and u<-.05 and f!='Thumb'): continue
            for g in list(b.data.vertices[i].groups):
                if g.group in G: nm[g.group].remove([i])
            # soft blend over each joint
            prev=MX+sd+'Hand' if k==1 else n_[:-1]+str(k-1);w1=max(.5,min(1,.5+u*2.2)) if u<.25 else 1
            for q,v in((n_,w1),(prev,1-w1)):
                if v>.005:
                    g=gn.get(q) or b.vertex_groups.new(name=q);gn[q]=g;nm[g.index]=g;G.add(g.index);g.add([i],v,'REPLACE')
            has[i]=True
    for _ in range(40):
        new=[]
        for i in miss:
            if has[i]: continue
            src=[j for j in nb[i] if has[j]]
            if src:
                a={}
                for j in src:
                    for g in b.data.vertices[j].groups:
                        if g.group in G:a[g.group]=a.get(g.group,0)+g.weight/len(src)
                new.append((i,a))
        if not new:break
        for i,a in new:
            for g,v in a.items(): nm[g].add([i],v,'REPLACE')
            has[i]=True
    obs={'body':b}
    for sub,f in assets:
        p=AssetService.find_asset_absolute_path(f,asset_subdir=sub); assert p,f
        o=HumanService.add_mhclo_asset(p,b,asset_type={'clothes':'Clothes'}.get(sub,sub.capitalize()),subdiv_levels=0)
        obs[f.split('.')[0]]=o
    return r,obs
def upd(): bpy.context.view_layer.update()
def rotw(r,bone,q):
    pb=r.pose.bones[MX+bone];m=pb.matrix.copy();h=m.translation.copy()
    pb.matrix=M.Translation(h)@q.to_matrix().to_4x4()@M.Translation(-h)@m;upd()
def hd(r,b): return r.pose.bones[MX+b].head.copy()
def aim(r,bone,child,d):
    c=hd(r,child)-hd(r,bone);rotw(r,bone,c.rotation_difference(V(d)))
def seat(r,big=0):
    aim_=[]
    for s,x in (('Left',1),('Right',-1)):
        aim(r,s+'UpLeg',s+'Leg',(x*.46,-.86,-.10))
        aim(r,s+'Leg',s+'Foot',(x*.05,.12,-1))
        aim(r,s+'Foot',s+'ToeBase',(x*.25,-.9,-.36))
        # arm IK to handle
        T=hd(r,'Hips')+V((x*(.17+.03*big),-.60-.09*big,.20+.20*big))
        sh=hd(r,s+'Arm');a=(hd(r,s+'ForeArm')-sh).length;f=(hd(r,s+'Hand')-hd(r,s+'ForeArm')).length
        W=T+V((x*.015,.085,.035));dv=W-sh;L=min(dv.length,(a+f)*.985);u=dv.normalized()
        ca=(a*a+L*L-f*f)/(2*a*L);pole=V((x*1.0,.1,-.55));pole=(pole-u*pole.dot(u)).normalized()
        el=sh+u*(a*ca)+pole*(a*math.sqrt(max(0,1-ca*ca)))
        aim(r,s+'Arm',s+'ForeArm',el-sh);aim(r,s+'ForeArm',s+'Hand',sh+u*L-el)
        def frame(y,ac):
            y=y.normalized();z=(ac-y*ac.dot(y)).normalized();return M((y,z,y.cross(z))).transposed()
        for bone,k in (('ForeArm',.5),('Hand',1)):
            y=hd(r,s+'HandMiddle1')-hd(r,s+'Hand');ac=hd(r,s+'HandIndex1')-hd(r,s+'HandPinky1')
            want=frame(V((0,-1,-.25)),V((-x,0,0)))
            q=(want@frame(y,ac).inverted()).to_quaternion()
            if bone=='ForeArm':
                ax=(hd(r,s+'Hand')-hd(r,s+'ForeArm')).normalized()
                pr=q.x*ax.x+q.y*ax.y+q.z*ax.z;tw=2*math.atan2(pr,q.w)
                if tw>math.pi:tw-=2*math.pi
                if tw<-math.pi:tw+=2*math.pi
                q=Q(ax,tw*k)
            rotw(r,s+bone,q)
        for fn in ('Index','Middle','Ring','Pinky'):
            for i,an in ((1,62),(2,78),(3,50)): rotw(r,f'{s}Hand{fn}{i}',Q(V((1,0,0)),math.radians(an)))
        rotw(r,s+'HandThumb1',Q(V((1,0,0)),math.radians(35)));rotw(r,s+'HandThumb2',Q(V((1,0,0)),math.radians(35)))
def ev(o):
    dg=bpy.context.evaluated_depsgraph_get();e=o.evaluated_get(dg);me=e.to_mesh()
    c=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',c);c=c.reshape(-1,3)
    mw=np.array(o.matrix_world);return c@mw[:3,:3].T+mw[:3,3]
def polys(o):
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());return [tuple(p.vertices) for p in e.to_mesh().polygons]
def weights(o):
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());me=e.to_mesh();n={g.index:g.name for g in o.vertex_groups}
    return [{n[g.group]:g.weight for g in v.groups if n.get(g.group,'').startswith(MX) and g.weight>.004} for v in me.vertices]
def uvs(o):
    me=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();u=me.uv_layers[0].data;return [tuple(x.uv) for x in u]
def normals(c,ps):
    n=np.zeros_like(c)
    for p in ps:
        a=c[list(p)];k=np.cross(a[2 if len(p)>2 else 1]-a[0],(a[3] if len(p)>3 else a[2])-a[1 if len(p)>3 else 0]);n[list(p)]+=k
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
def adj(n,ps):
    A=[set() for _ in range(n)]
    for p in ps:
        for i in range(len(p)): A[p[i]].add(p[i-1]);A[p[i-1]].add(p[i])
    return A
def smooth(c,A,it,k=.5,fix=None):
    for _ in range(it):
        m=np.array([c[list(a)].mean(0) if a else c[i] for i,a in enumerate(A)]);n=c+(m-c)*k
        if fix is not None:n[fix]=c[fix]
        c=n
    return c
def subdiv(c,ps,lv):
    me=bpy.data.meshes.new('t');me.from_pydata([tuple(x) for x in c],[],ps);o=bpy.data.objects.new('t',me);bpy.context.collection.objects.link(o)
    m=o.modifiers.new('s','SUBSURF');m.levels=lv;m.render_levels=lv;upd()
    r=ev(o),polys(o);bpy.data.objects.remove(o);return r
def outside(c,bvh,mg):
    for i in range(len(c)):
        h=bvh.find_nearest(V(c[i]))
        if h[0] is None: continue
        s=(V(c[i])-h[0]).dot(h[1])
        if s<mg: c[i]=np.array(h[0]+h[1]*mg)
    return c
S={}  # topology shared between builds
def cloth(rest,pose,ps,w,big=0):
    """returns dict name->coords; topology goes to S"""
    out={}
    if 'sel' not in S:
        J=S['J'];wz=J['Spine'].z;arm=lambda i:sum(v for k,v in w[i].items() if 'Arm' in k or 'Hand' in k)
        lo=lambda i:sum(v for k,v in w[i].items() if any(t in k for t in('Leg','Hips','Spine')) )
        def bl(i):
            x,y,z=rest[i];ax=abs(x)
            if arm(i)>.5:
                a=J['LeftArm'];b=J['LeftForeArm'];d=b-a;t=(V((ax,y,z))-a).dot(d)/d.length_squared;return t<.62
            if z<J['Spine1'].z+.015: return False
            neck=J['Neck'];r=((x)**2+((y-neck.y)*1.0)**2)**.5
            front=y<neck.y
            return z<neck.z-(.075 if front else .05)+ max(0,ax-.075)*1.1
        def pn(i):
            z=rest[i][2]; return arm(i)<.2 and J['LeftFoot'].z+.015<z<wz+.12
        S['sel']=1
        for nm,fn in(('blouse',bl),('drape',pn)):
            f=[p for p in ps if all(fn(i) for i in p)];ids=sorted({i for p in f for i in p});mp={v:k for k,v in enumerate(ids)}
            S[nm]=dict(ids=ids,ps=[tuple(mp[i] for i in p) for p in f])
            print(nm,len(ids),len(f))
        cov={p for nm in('blouse','drape') for p in ()}
        S['covered']=(bl,pn)
    N=normals(pose,ps);bvh=BVHTree.FromPolygons([tuple(x) for x in pose],ps)
    for nm,off,it,lv in(('blouse',.011,7,1),('drape',.016,9,2)):
        t=S[nm];ids=t['ids'];A=t.setdefault('A',adj(len(ids),t['ps']))
        c=pose[ids]+N[ids]*off;c=smooth(c,A,it);c=outside(c,bvh,off*.8)
        c2,p2=subdiv(c,t['ps'],lv)
        if 'rest' not in t:
            t['rest'],_=subdiv(rest[ids],t['ps'],lv);t['p2']=p2
            # weights via nearest source vertex
            from mathutils.kdtree import KDTree
            kd=KDTree(len(ids));[kd.insert(rest[i],i) for i in ids];kd.balance()
            W=[]
            for q in t['rest']:
                acc={};tot=0
                for co,i,d in kd.find_n(q,3):
                    k=1/(d+1e-4);tot+=k
                    for g,v in w[i].items(): acc[g]=acc.get(g,0)+v*k
                W.append({g:v/tot for g,v in acc.items()})
            t['w']=W
        n2=normals(c2,p2)
        R=t['rest'];J=S['J']
        if nm=='drape':
            s=np.sign(R[:,0]);s[s==0]=1;kx=J['LeftLeg'].x
            h=(J['LeftUpLeg'].z+.04-R[:,2])/(J['LeftUpLeg'].z-J['LeftFoot'].z);h=np.clip(h,0,1)
            cx=s*np.interp(R[:,2],[J['LeftFoot'].z,J['LeftLeg'].z,J['LeftUpLeg'].z],[J['LeftFoot'].x,kx,J['LeftUpLeg'].x])
            ph=np.arctan2(R[:,0]-cx,-(R[:,1]+.03))
            fold=np.sin(ph*9+s*R[:,2]*9)*.6+np.sin(ph*17+R[:,2]*6)*.25+np.sin(R[:,2]*38+ph*2)*.35
            amp=.003+.012*h**1.2;loose=.004+.035*h**1.5
            c2=c2+n2*(loose+amp*fold)[:,None]
            t['uv']=np.stack([ph/math.pi*1.2,R[:,2]*2.3],1);hz=J['LeftFoot'].z+.065;t['mi']=[1 if R[list(q),2].mean()<hz else 0 for q in t['p2']]
        else:
            c2=c2+n2*(.0012*np.sin(R[:,2]*90+R[:,0]*25))[:,None]
            t['uv']=np.stack([R[:,0]*3.2,R[:,2]*3.2],1)
        t['p']=t['p2'];out[nm]=c2
    # pallu -----------------------------------------------------------
    P=S['PJ'];armv=S.setdefault('armv',{i for i in range(len(pose)) if sum(v for k,v in w[i].items() if any(t in k for t in('Arm','Hand','Head','UpLeg','Leg')))>.45})
    tp=[p for p in ps if not any(i in armv for i in p)]
    allc=[tuple(x) for x in pose];tp=list(tp);o=len(allc);allc+=[tuple(x) for x in out['drape']]
    tb=BVHTree.FromPolygons(allc,tp);
    hip=P['Hips'];nk=P['Neck'];L=P['LeftArm'];sx=L.x
    top=nk.z;wz=hip.z+.10
    cp=[V((-.34,.10,wz+.02)),V((-.36,-.22,wz+.05)),V((-.16,-.55,wz+.14)),V((.05,-.52,wz+.27)),V((sx*.62,-.28,top-.02)),V((sx*.68,-.02,top+.16)),V((sx*.70,.26,top-.02)),V((sx*.62,.42,wz+.18)),V((sx*.55,.45,wz-.02))]
    def cr(t):
        t=t*(len(cp)-1);i=min(int(t),len(cp)-2);f=t-i;p0,p1,p2,p3=cp[max(i-1,0)],cp[i],cp[i+1],cp[min(i+2,len(cp)-1)]
        return .5*((2*p1)+(p2-p0)*f+(2*p0-5*p1+4*p2-p3)*f*f+(3*p1-p0-3*p2+p3)*f**3)
    nu,nv=30,120;gr=np.full((nv,nu,3),np.nan)
    for j in range(nv):
        t=j/(nv-1);p=cr(t);tn=(cr(min(1,t+.01))-cr(max(0,t-.01))).normalized()
        wd=np.interp(t,[0,.3,.5,.62,.8,1],[.14,.18,.16,.085,.11,.14])
        for i in range(nu):
            a=(i/(nu-1)-.5)*2
            def axis(q): return V((sx*.35*max(0,min(1,(q.z-wz-.12)/.2)),hip.y*.5+nk.y*.5,max(hip.z+.03,min(top-.13,q.z))))
            c=axis(p);r=(p-c).normalized();side=tn.cross(r).normalized();q=p+side*a*wd*1.25
            c=axis(q);dr=(c-q).normalized();hit=tb.ray_cast(q-dr*.6,dr,3)
            if hit[0] is not None: gr[j,i]=np.array(hit[0]-dr*.012)
    bad=np.isnan(gr[:,:,0]);print('pallu miss',bad.sum())
    for i in range(nu):
        g=~bad[:,i]
        for k in range(3): gr[:,i,k]=np.interp(np.arange(nv),np.arange(nv)[g],gr[g,i,k])
    pp=[(j*nu+i,j*nu+i+1,(j+1)*nu+i+1,(j+1)*nu+i) for j in range(nv-1) for i in range(nu-1)]
    A=S.setdefault('pA',adj(nu*nv,pp));c=smooth(gr.reshape(-1,3),A,18)
    bb=BVHTree.FromPolygons(allc[:o]+[tuple(x) for x in out['blouse']]+[tuple(x) for x in out['drape']],tp+[tuple(i+o for i in p) for p in S['blouse']['p']]+[tuple(i+o+len(out['blouse']) for i in p) for p in S['drape']['p']])
    c=outside(c,bb,.018);c=smooth(c,A,5);c=outside(c,bb,.014);c=smooth(c,A,1)
    n=normals(c,pp);C=V(cp[3]);
    ce=np.array(axis(V((0,0,wz+.2))));sg=np.sign(((c-ce)*n).sum(1).mean());n*=sg;S['flip']=sg<0
    ii=np.tile(np.arange(nu),nv)/(nu-1);jj=np.repeat(np.arange(nv),nu)/(nv-1)
    c=c+n*((.5+.5*np.sin(ii*math.pi*2*5.5+jj*3))*.009)[:,None]
    S['pallu']=dict(p=[q[::-1] if S['flip'] else q for q in pp],uv=np.stack([jj*2.6,ii],1))
    if 'w' not in S['pallu']:
        from mathutils.kdtree import KDTree
        kd=S.get('kd')
        if not kd:
            kd=KDTree(len(pose));[kd.insert(pose[i],i) for i in range(len(pose)) if i not in armv];kd.balance()
        S['pallu']['w']=S.setdefault('pw',[ {g:v for g,v in w[kd.find(q)[1]].items()} for q in c])
    out['pallu']=c
    # lap -------------------------------------------------------------
    db=BVHTree.FromPolygons([tuple(x) for x in out['drape']],S['drape']['p']);nu2,n1,n2=49,20,12;G_=np.zeros((n1+n2,nu2,3));pl=hip.z-.155-.07*big
    rid=[]
    for sd in('Left','Right'):
        a=P[sd+'UpLeg'];b=P[sd+'Leg'];r=[]
        for j in range(n1):
            t=.05+1.02*j/(n1-1);c=a+(b-a)*t;h=db.ray_cast(V((c.x,c.y,c.z+.5)),V((0,0,-1)))
            r.append(np.array(h[0]) if h[0] else np.array([c.x,c.y,c.z+.09]))
        r=np.array(r)
        for _ in range(4): r[1:-1]=r[1:-1]*.5+(r[:-2]+r[2:])*.25
        rid.append(r)
    for i in range(nu2):
        u=i/(nu2-1);sag=4*u*(1-u)
        for j in range(n1):
            p=rid[0][j]*(1-u)+rid[1][j]*u;p[2]+=.006-.035*sag*min(1,j/6);p[2]=max(p[2],pl+.02);G_[j,i]=p
        e=G_[n1-1,i].copy()
        for j in range(n2):
            t=(j+1)/n2;q=e.copy();q[1]-=.050*math.sin(min(1,t*1.8)*math.pi/2);q[2]=e[2]+(pl+.004-e[2])*t**1.25
            q[1]+=.010*t*math.sin(u*math.pi*2*7);G_[n1+j,i]=q
        for j in range(n1): G_[j,i][2]+=.004*(j/n1)*math.sin(u*math.pi*2*7)
    lp=[(j*nu2+i,(j+1)*nu2+i,(j+1)*nu2+i+1,j*nu2+i+1) for j in range(n1+n2-1) for i in range(nu2-1)]
    c=smooth(G_.reshape(-1,3),S.setdefault('lA',adj(nu2*(n1+n2),lp)),2,.4);nz=normals(c,lp)
    if 'lap' not in S:
        if nz[:nu2*n1,2].mean()<0: lp=[q[::-1] for q in lp]
        S['lap']=dict(p=lp,w=[{MX+'Hips':1}]*len(c),uv=np.stack([np.tile(np.arange(nu2),n1+n2)/nu2*2,np.repeat(np.arange(n1+n2),nu2)/(n1+n2)*2],1))
    out['lap']=c
    # hair ------------------------------------------------------------
    if 'hair' not in S:
        J=S['J'];hc=[i for i in range(len(pose)) if w[i].get(MX+'Head',0)>.5];q=rest[hc];ez=S['eyez'];topz=q[:,2].max()
        cen=np.array([0,(q[q[:,2]>ez+.03][:,1].min()+q[q[:,2]>ez+.03][:,1].max())/2+.004,ez+.028]);S['hcen']=cen
        def eh(P_):
            d=P_-cen;az=np.degrees(np.arctan2(np.abs(d[:,0]),-d[:,1]));el=np.degrees(np.arctan2(d[:,2],np.hypot(d[:,0],d[:,1])))
            return el-np.interp(az,[0,22,42,58,70,80,100,114,126,150,180],[15,15,10,-2,-14,-12,-8,-14,-34,-44,-46]),az,el
        d,az,el=eh(rest);hs=set(hc);ok=lambda i:i in hs and d[i]>-7
        f=[p for p in ps if all(ok(i) for i in p)];ids=sorted({i for p in f for i in p});mp={v:k for k,v in enumerate(ids)}
        S['hair']=dict(ids=ids,ps=[tuple(mp[i] for i in p) for p in f]);print('hair',len(ids))
        t=S['hair'];rs,t['p']=subdiv(rest[ids],t['ps'],2);t['w']=[{MX+'Head':1}]*len(rs)
        d,az,el=eh(rs);t['d']=d;v=rs-cen
        # strand coordinate: angle around axis running to the bun (back, slightly low)
        bx=np.array([0,.93,-.12]);bx/=np.linalg.norm(bx);up=np.array([0,0,1.])-bx*bx[2];up/=np.linalg.norm(up);sd=np.cross(bx,up)
        t['st']=np.arctan2(v@sd,v@up);t['uv']=np.stack([t['st']/math.pi*3,np.clip((d+4)/14,0.02,.98)],1);t['part']=np.zeros(len(rs))
    t=S['hair'];hb_=pose[t['ids']]+N[t['ids']]*.001;c,_=subdiv(hb_,t['ps'],2);n=normals(c,t['p'])
    vol=np.clip((t['d']+3)/16,0,1);st=t['st']
    c=c+n*(.0015+vol*.0105-t['part']*.0085*vol+vol*(.0011*np.sin(st*70)+.0008*np.sin(st*131+1)+.0008*np.sin(st*37)))[:,None];out['hair']=c
    H=P['Head'];hv=c;cen=hv.mean(0);bk=hv[:,1].max();m=hv[hv[:,1]>bk-.012].mean(0);C0=V((0,bk+.026,m[2]-.022))
    vs=[];fs=[];uv=[];nn,mm=56,24
    for j in range(mm+1):
        for i in range(nn):
            a=2*math.pi*i/nn;e=math.pi*j/mm;tw=a*5+e*3.2;r=.047*(1+.05*math.sin(tw)+.012*math.sin(tw*7))
            vs.append((C0.x+r*1.08*math.sin(e)*math.cos(a),C0.y-r*.80*math.cos(e),C0.z+r*math.sin(e)*math.sin(a)));uv.append((tw/2/math.pi*1.0,e))
    for j in range(mm):
        for i in range(nn): fs.append((j*nn+i,(j+1)*nn+i,(j+1)*nn+(i+1)%nn,j*nn+(i+1)%nn))
    S['bun']=dict(p=fs,w=[{MX+'Head':1}]*len(vs),uv=np.array(uv));out['bun']=np.array(vs)
    import random as rn;rg=rn.Random(4);vs=[];fs=[]
    for k in range(54):
        a=2*math.pi*k/54;rr=.050+rg.uniform(-.003,.003);b0=len(vs);cc=V((C0.x+rr*1.08*math.cos(a),C0.y-.016+rg.uniform(-.004,.004)+(.006 if k%2 else -.004),C0.z+rr*math.sin(a)));r=rg.uniform(.0058,.0078)
        for j in range(5):
            for i in range(7):
                aa=2*math.pi*i/7;e=math.pi*j/4;vs.append(tuple(cc+V((math.sin(e)*math.cos(aa),math.sin(e)*math.sin(aa),math.cos(e)))*r*(1+.25*(i%2))))
        for j in range(4):
            for i in range(7): fs.append((b0+j*7+i,b0+(j+1)*7+i,b0+(j+1)*7+(i+1)%7,b0+j*7+(i+1)%7))
    S['gajra']=dict(p=fs,w=[{MX+'Head':1}]*len(vs),uv=np.zeros((len(vs),2)));pass
    # jewels ----------------------------------------------------------
    vs=[];fs=[];jw=[]
    def tor(c,ax,R,r,bone,n=28,m=8,sy=1):
        ax=ax.normalized();u=ax.orthogonal().normalized();v=ax.cross(u);b0=len(vs)
        for i in range(n):
            a=2*math.pi*i/n;d=u*math.cos(a)+v*math.sin(a)
            for k in range(m):
                e=2*math.pi*k/m;vs.append(tuple(c+d*(R+r*math.cos(e))+ax*r*math.sin(e)));jw.append({MX+bone:1})
        for i in range(n):
            for k in range(m): fs.append((b0+i*m+k,b0+((i+1)%n)*m+k,b0+((i+1)%n)*m+(k+1)%m,b0+i*m+(k+1)%m))
    def sph(c,r,bone,sc=(1,1,1),n=10,m=6):
        b0=len(vs)
        for j in range(m+1):
            for i in range(n):
                a=2*math.pi*i/n;e=math.pi*j/m;vs.append(tuple(c+V((r*sc[0]*math.sin(e)*math.cos(a),r*sc[1]*math.sin(e)*math.sin(a),r*sc[2]*math.cos(e)))));jw.append({MX+bone:1})
        for j in range(m):
            for i in range(n): fs.append((b0+j*n+i,b0+(j+1)*n+i,b0+(j+1)*n+(i+1)%n,b0+j*n+(i+1)%n))
    for s in('Left','Right'):
        a=P[s+'ForeArm'];b=P[s+'Hand'];d=(b-a);ids=S.setdefault('fa'+s,[i for i in range(len(pose)) if w[i].get(MX+s+'ForeArm',0)>.3])
        q=pose[ids]
        for k in range(1):
            t=.86;c=a+d*t;dd=np.array(d.normalized());al=(q-np.array(c))@dd;near=q[abs(al)<.014]
            if len(near)<4:near=q[np.argsort(abs(al))[:10]]
            pr=near-np.array(c);pr=pr-np.outer(pr@dd,dd);cc=pr.mean(0);R=np.linalg.norm(pr-cc,axis=1).max()
            tor(c+V(cc),d,R+.007,.0085,s+'ForeArm')
    hb=[i for i in range(len(pose)) if w[i].get(MX+'Head',0)>.5] if 'hb' not in S else S['hb'];S['hb']=hb
    if 'ear' not in S:
        hz=S['J']['Head'].z;q=rest[hb];S['ear']=[]
        for sgn in(1,-1):
            m=q[:,0]*sgn;c1=[(m[k],k) for k in range(len(q))];xm=max(m);e=[k for v,k in c1 if v>xm-.022];S['ear'].append(hb[min(e,key=lambda k:q[k][2])])
        eye=S['eyez'];f=[k for k in range(len(q)) if abs(q[k][0])<.012 and abs(q[k][2]-eye-.024)<.012];S['bindi']=hb[min(f,key=lambda k:abs(q[k][0])*3+abs(q[k][2]-eye-.022))]
    for e in S['ear']:
        c=V(pose[e]);sph(c+V((0,-.004,-.004)),.0065,'Head');sph(c+V((0,-.003,-.017)),.0095,'Head')
    # necklace
    nb=BVHTree.FromPolygons([tuple(x) for x in pose]+[tuple(x) for x in out['blouse']],ps+[tuple(i+len(pose) for i in p) for p in S['blouse']['p']])
    o1=len(pose);o2=o1+len(out['blouse']);nb=BVHTree.FromPolygons([tuple(x) for x in pose]+[tuple(x) for x in out['blouse']]+[tuple(x) for x in out['pallu']],[p for p in ps if not any(i in armv for i in p)]+[tuple(i+o1 for i in p) for p in S['blouse']['p']]+[tuple(i+o2 for i in p) for p in S['pallu']['p']])
    path=[];nn=61
    for k in range(nn):
        a=(k/(nn-1)-.5)*2;q=V((a*.072,nk.y-.6,nk.z+.004-.150*(1-abs(a))**.95));h=nb.ray_cast(q,V((0,1,0)))
        path.append(np.array(h[0]+V((0,-.006,0))) if h[0] else np.array([q.x,nk.y,q.z]))
    path=np.array(path)
    for _ in range(3): path[1:-1]=path[1:-1]*.5+(path[:-2]+path[2:])*.25
    for _ in range(2):
        for k in range(nn):
            h=nb.ray_cast(V((path[k][0],nk.y-.6,path[k][2])),V((0,1,0)))
            if h[0]: path[k][1]=min(path[k][1],h[0].y-.009)
        path[1:-1,1]=np.minimum(path[1:-1,1],path[1:-1,1]*.4+(path[:-2,1]+path[2:,1])*.3)
    b0=len(vs);m=8
    for k in range(nn):
        d=path[min(k+1,nn-1)]-path[max(k-1,0)];d/=np.linalg.norm(d);u=np.cross(d,[0,-1,0]);u/=np.linalg.norm(u);w_=np.cross(u,d)
        for e in range(m):
            an=2*math.pi*e/m;vs.append(tuple(path[k]+u*.0095*math.cos(an)+w_*.0045*math.sin(an)));jw.append({MX+'Spine2':1})
    for k in range(nn-1):
        for e in range(m): fs.append((b0+k*m+e,b0+k*m+(e+1)%m,b0+(k+1)*m+(e+1)%m,b0+(k+1)*m+e))
    S['nb']=len(fs);c=V(pose[S['bindi']]);sph(c+V((0,-.0005,0)),.0115,'Head',(1,.35,1.0),16,8)
    S['jewels']=dict(p=fs,w=jw,uv=np.zeros((len(vs),2)));out['jewels']=np.array(vs)
    return out
def mat(n,tex=None,col=(1,1,1),rough=.6,metal=0,alpha=False,two=False):
    m=bpy.data.materials.new(n);m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;b.inputs['Base Color'].default_value=(*col,1)
    if tex:
        t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(os.path.join(SP,tex));t.location=(-600,0)
        nt.links.new(t.outputs['Color'],b.inputs['Base Color'])
        if alpha: nt.links.new(t.outputs['Alpha'],b.inputs['Alpha'])
    m.use_backface_culling=not two;return m
def mk(name,c,ps,w,rig,uvv=None,uvl=None,mats=(),mi=None,keys={}):
    me=bpy.data.meshes.new(name);me.from_pydata([tuple(map(float,x)) for x in c],[],ps);o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
    u=me.uv_layers.new(name='UVMap')
    if uvl is not None:
        for l,x in zip(u.data,uvl): l.uv=x
    else:
        for p in me.polygons:
            q=[list(uvv[me.loops[l].vertex_index]) for l in p.loop_indices]
            if name=='drape' and max(x[0] for x in q)-min(x[0] for x in q)>1.2:
                for x in q:
                    if x[0]<0:x[0]+=2.4
            if name=='hair' and max(x[0] for x in q)-min(x[0] for x in q)>3:
                for x in q:
                    if x[0]<0:x[0]+=6
            for l,x in zip(p.loop_indices,q): u.data[l].uv=x
    for m in mats: me.materials.append(m)
    if mi: me.polygons.foreach_set('material_index',mi)
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    gs={}
    for i,d in enumerate(w):
        top=sorted(d.items(),key=lambda x:-x[1])[:4];t=sum(x[1] for x in top) or 1
        if not top: top=[(MX+'Hips',1)]
        for g,v in top:
            if g not in gs: gs[g]=o.vertex_groups.new(name=g)
            gs[g].add([i],v/t,'REPLACE')
    if keys:
        o.shape_key_add(name='Basis')
        for k,cc in keys.items():
            if np.abs(cc-c).max()<1e-5: continue
            s=o.shape_key_add(name=k,from_mix=False);s.data.foreach_set('co',cc.astype('f').ravel())
    o.parent=rig;m=o.modifiers.new('Armature','ARMATURE');m.object=rig;return o
AS='dl/assets/'
FACE=[('eyes','high-poly.mhclo'),('eyebrows','eyebrow001.mhclo'),('eyelashes','eyelashes02.mhclo'),('teeth','teeth_base.mhclo')]
race=dict(asian=.22,caucasian=.56,african=.22)
def export(path,sel):
    bpy.ops.object.select_all(action='DESELECT')
    for o in sel:o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(SP,path),export_format='GLB',use_selection=True,export_animations=False,export_morph_normal=True,export_image_format='AUTO',export_yup=True,export_skins=True,export_all_influences=False)
    print('SIZE',os.path.getsize(path)/1e6)
def strip(rig,keep):
    for o in list(bpy.data.objects):
        if o not in keep and o is not rig: bpy.data.objects.remove(o)
SMILE={'mouth-corner-puller':1.0,'eye-@-opened-up':.55,'eyebrows-@-up':.7,'eyebrows-@-inner-up':.45}
FACEX={'eyes/#-eye-scale-incr': 0.85, 'head/head-round': 0.6, 'head/head-fat-incr': 0.7, 'cheek/#-cheek-volume-incr': 1.0}
if WHO=='aunty':
    base=dict(gender=0.0,age=.60,muscle=.45,weight=.86,proportions=.45,height=.36,cupsize=.68,firmness=.4,race=race)
    ex0={'stomach/stomach-pregnant-incr':.35,'neck/neck-double-incr':.45,**FACEX,'arms/#-upperarm-fat-incr':.5,'arms/#-lowerarm-fat-incr':.3}
    big=dict(base,weight=1.0,cupsize=.85,race=race)
    ex1={'stomach/stomach-pregnant-incr':1,'neck/neck-double-incr':1,**FACEX,'arms/#-upperarm-fat-incr':1,'arms/#-lowerarm-fat-incr':1,'torso/torso-scale-horiz-incr':.9,'torso/torso-scale-depth-incr':1,'hip/hip-scale-horiz-incr':1,'hip/hip-scale-depth-incr':.9,'torso/measure-waist-circ-incr':1,'torso/measure-hips-circ-incr':1}
    L={'mouth-corner-puller':1,'mouth-open':.75,'mouth-elevation':.4,'eye-@-slit':.45,'eyebrows-@-up':.4}
    I0=.52
    runs=[('Basis',base,ex0,SMILE,I0),('fat',big,ex1,SMILE,1.2),('laugh',base,ex0,L,I0),('blink',base,ex0,dict(SMILE,**{'eye-@-closure':1,'eye-@-opened-up':0}),I0),('angry',base,ex0,{'eyebrows-@-down':1,'mouth-depression':.7,'mouth-compression':.4},I0)]
    ALL=[x[0] for x in runs];part=sys.argv[sys.argv.index('--')+2]
    first=runs[0];runs=[x for x in runs if x[0] in('Basis',part)]
    assets=FACE
    DATA={};meta={}
    for nm,ma,exx,xp,inf in runs:
        clear();rig,obs=human(ma,exx,xp,assets,inf);upd()
        J={b.name[len(MX):]:b.head_local.copy() for b in rig.data.bones}
        if 'eyez' not in S:
            S['eyez']=float(ev(obs['high-poly'])[:,2].mean())
        if 'J' not in S: S['J']=J
        rest=ev(obs['body']);seat(rig,1 if nm=='fat' else .25);print('GRIP',nm,rig.pose.bones[MX+'LeftHandMiddle1'].tail-rig.pose.bones[MX+'Hips'].head,rig.pose.bones[MX+'LeftHandMiddle2'].tail-rig.pose.bones[MX+'Hips'].head,rig.pose.bones[MX+'LeftHandMiddle3'].tail-rig.pose.bones[MX+'Hips'].head,rig.pose.bones[MX+'LeftHand'].head-rig.pose.bones[MX+'Hips'].head);print('HIPS',nm,rig.pose.bones[MX+'Hips'].head,rig.pose.bones[MX+'LeftFoot'].head,rig.pose.bones[MX+'LeftHand'].head)
        S['PJ']={b.name[len(MX):]:b.head.copy() for b in rig.pose.bones}
        c={k:ev(o) for k,o in obs.items()}
        if nm=='Basis':
            for k,o in obs.items(): meta[k]=dict(p=polys(o),w=weights(o),uvl=uvs(o))
            S['rest0']=rest
        c.update(cloth(S['rest0'],c['body'],meta['body']['p'],meta['body']['w'],1 if nm=='fat' else 0))
        # keep hips fixed between builds so she grows around the seat
        h=np.array(S['PJ']['Hips'])
        if 'h0' not in S:S['h0']=h
        for k in c:c[k]=c[k]-(h-S['h0'])
        DATA[nm]=c;print('BUILT',nm,{k:len(v) for k,v in c.items()})
    if part!='join':
        np.savez('out/part_%s.tmp.npz'%part,**DATA[part]);os.replace('out/part_%s.tmp.npz'%part,'out/part_%s.npz'%part);sys.stdout.flush();os._exit(0)
    import time;t0=time.time()
    for q in ALL[1:]:
        f='out/part_%s.npz'%q
        while not os.path.exists(f):
            time.sleep(.5);assert time.time()-t0<150,'timeout '+q
        DATA[q]=dict(np.load(f))
    # final rig = Basis seated as rest pose
    clear();rig,obs=human(*first[1:4],[],first[4]);upd();seat(rig,.25)
    bpy.data.objects.remove(obs['body'])
    bpy.context.view_layer.objects.active=rig;bpy.ops.object.mode_set(mode='POSE');bpy.ops.pose.armature_apply();bpy.ops.object.mode_set(mode='OBJECT')
    bl,pn=S['covered'];w=meta['body']['w']
    M_={'body':[mat('skin','out/tex/aunty_skin.jpg',rough=.5)],'high-poly':[mat('eyes',AS+'eyes/materials/brown_eye.png',rough=.08,alpha=True)],'eyebrow001':[mat('brows',AS+'eyebrows/eyebrow001/eyebrow001.png',alpha=True,two=True)],'eyelashes02':[mat('lashes',AS+'eyelashes/eyelashes02/eyelashes02.png',alpha=True,two=True)],'teeth_base':[mat('teeth',AS+'teeth/teeth_base/teeth.png',rough=.25)],'hair':[mat('hair','out/tex/hair.png',rough=.45,alpha=True,two=True)],'bun':[mat('bunhair','out/tex/bun.jpg',rough=.45)],'gajra':[mat('gajra',col=(.95,.93,.84),rough=.7)],
     'blouse':[mat('blouse','out/tex/blouse.jpg',rough=.5,two=True)],'drape':[mat('saree','out/tex/saree.jpg',rough=.5,two=True),mat('hem','out/tex/hem.jpg',rough=.4,two=True)],'lap':[mat('saree','out/tex/saree.jpg',rough=.55,two=True)],'pallu':[mat('pallu','out/tex/pallu.jpg',rough=.42,two=True)],'jewels':[mat('gold',col=(.95,.62,.18),rough=.22,metal=1),mat('bindi',col=(.6,.005,.02),rough=.5)]}
    keep=[]
    for k in DATA['Basis']:
        keys={n:DATA[n][k] for n in DATA if n!='Basis'}
        if k in meta:
            p,uvl=meta[k]['p'],meta[k]['uvl']
            if k=='body':
                # drop skin safely hidden under cloth
                er=lambda i:bl(i)and True
                bd={}
                for nm in('blouse','drape'):
                    ids=set(S[nm]['ids']);cnt={}
                    for q in p:
                        if not all(i in ids for i in q):
                            for i in q: cnt[i]=1
                    bd[nm]={i for i in ids if i not in cnt}
                np_,nu_,l=[],[],0
                for q in p:
                    if not any(all(i in bd[n] for i in q) for n in bd): np_.append(q);nu_+=uvl[l:l+len(q)]
                    l+=len(q)
                p,uvl=np_,nu_
            o=mk(k,DATA['Basis'][k],p,meta[k]['w'],rig,uvl=uvl,mats=M_[k],keys=keys)
        else:
            t=S[k];mi=[0]*S['nb']+[1]*(len(t['p'])-S['nb']) if k=='jewels' else t.get('mi')
            o=mk(k,DATA['Basis'][k],t['p'],t['w'],rig,uvv=t['uv'],mats=M_[k],mi=mi,keys=keys)
        keep.append(o)
    export('out/aunty.glb',[rig]+keep)
else:
    ma=dict(gender=1.0,age=.5,muscle=.62,weight=.48,proportions=.7,height=.55,cupsize=.5,firmness=.5,race=race)
    clear();rig,obs=human(ma,{},{'mouth-corner-puller':.25},FACE+[('hair','short04.mhclo'),('clothes','male_casualsuit06.mhclo'),('clothes','shoes05.mhclo')]);upd()
    M_={'body':mat('skin','out/tex/player_skin.jpg',rough=.5),'high-poly':mat('eyes',AS+'eyes/materials/brown_eye.png',rough=.08,alpha=True),'eyebrow001':mat('brows',AS+'eyebrows/eyebrow001/eyebrow001.png',alpha=True,two=True),'eyelashes02':mat('lashes',AS+'eyelashes/eyelashes02/eyelashes02.png',alpha=True,two=True),'teeth_base':mat('teeth',AS+'teeth/teeth_base/teeth.png',rough=.25),'short04':mat('hair',AS+'hair/short04/short04_diffuse.png',rough=.5,alpha=True,two=True),'male_casualsuit06':mat('outfit','out/tex/male_casualsuit06_diffuse.jpg',rough=.85,two=True),'shoes05':mat('shoes','out/tex/shoes05_diffuse.jpg',rough=.6)}
    D={k:(ev(o),polys(o),weights(o),uvs(o)) for k,o in obs.items()}
    for o in obs.values(): bpy.data.objects.remove(o)
    keep=[mk(k,c,p,w,rig,uvl=u,mats=[M_[k]]) for k,(c,p,w,u) in D.items()]
    export('out/player.glb',[rig]+keep)
sc=bpy.context.scene;bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SP,f'out/{WHO}.blend'))
