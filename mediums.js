// Six live treatments. Work on the scene before laying out the interface so
// every number, hint and button stays sharp regardless of the chosen medium.
(function(){
  const T=THREE
  const fragment=`
  varying vec2 uv0;
  uniform sampler2D picture;
  uniform vec2 size;
  uniform int style;
  uniform float amount;
  uniform float split;
  uniform float dusk;
  float luma(vec3 v){return dot(v,vec3(.258,.614,.128));}
  vec3 ink=vec3(.057,.067,.166);
  float hash(vec2 p){
    vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }
  vec3 paper(vec2 uv){
    vec3 col=texture2D(picture,uv).rgb;
    return sRGBTransferOETF(vec4(col,1.)).rgb;
  }
  float dots(vec2 px,float strength){
    vec2 f=fract(px)-.5;
    return 1.-smoothstep(strength-.05,strength+.05,length(f));
  }
  vec3 band(vec3 c,float steps){
    vec3 v=steps*c;
    return (floor(v)+smoothstep(vec3(.36),vec3(.65),fract(v)))/steps;
  }
  void main(){
    vec2 uv=uv0;
    vec2 px=uv*size;
    vec2 stepUV=1./size;
    float scale=clamp(size.y/850.,.55,1.8);
    float grain=hash(floor(px))-.5;
    vec3 source=paper(uv),color=source;
    if(style==3){
      // Snap to a virtual framebuffer and use ordered two-axis dithering.
      float n=max(2.,floor(size.y/226.+.5));
      vec2 cell=floor(px/n);
      vec3 c=paper((cell+.5)*n/size);
      float order=mod(2.*mod(cell.x,2.)+3.*mod(cell.y,2.),4.)*.25-.375;
      c=mix(vec3(luma(c)),c,1.24);
      color=floor(clamp(c,0.,1.)*vec3(8.,9.,8.)+.5+.68*order)/vec3(8.,9.,8.);
      color=mix(vec3(.05,.045,.14),color,.953);
      color*=.958+.042*step(.19,fract(px.y/n));
    } else if(style==0){
      // Vinyl. A small highlight halo and soft shoulder to the whites.
      vec2 d=stepUV*4.*scale;
      vec3 halo=(paper(uv+d)+paper(uv-d)+paper(uv+vec2(d.x,-d.y))+paper(uv+vec2(-d.x,d.y)))*.25;
      color=mix(vec3(luma(source)),source,1.065);
      color=(color-.46)*1.045+.46;
      color+=max(vec3(0.),halo-.69)*(.18+.16*dusk);
      color+=vec3(.019,.018,.042)*pow(1.-luma(source),2.);
    } else {
      vec2 p=px/scale;
      vec2 d=stepUV*scale*(style==2?2.1:1.28);
      if(style==2 || style==4){
        float warp=noise(p*.13)+.48*noise(p*.031)+grain*.55-.72;
        uv+=stepUV*scale*vec2(warp,noise(p.yx*.11)-.5+grain*.29)*(style==2?2.85:1.52);
      }
      vec3 c=paper(uv);
      vec3 a=paper(uv+vec2(d.x,0.)),b=paper(uv-vec2(d.x,0.));
      vec3 e=paper(uv+vec2(0.,d.y)),f=paper(uv-vec2(0.,d.y));
      vec3 avg=(a+b+e+f)*.25;
      float edge=smoothstep(.095,.56,length(a-b)+length(e-f));
      float l=luma(c);
      float tooth=(noise(p*.45)-.5)*.095+grain*.062;
      if(style==1){
        // Comic. A dark contour pass over screened shadow tones.
        float halftone=dots(vec2(p.x+p.y,p.x-p.y)/6.2,clamp(.37-.47*l,0.,.35));
        color=band(mix(vec3(l),c,1.28),6.);
        color=mix(color,ink,halftone*.29);
        color=mix(color,ink,.91*edge);
        color=mix(color,vec3(1.,.96,.85),.036);
      } else if(style==2){
        // Gouache. A dry brush with broken bristle edges, pigment and tooth.
        vec2 q=mat2(.85,-.52,.52,.85)*p;
        float hairs=noise(q*vec2(.079,.56));
        vec2 brush=stepUV*scale*(vec2(3.9,-2.2)*hairs);
        vec3 daub=(paper(uv+brush)+paper(uv-brush))*.5;
        vec3 wet=mix(c,avg,.34)+.24*(daub-c);
        float salt=noise(p*.045)-.5;
        color=mix(wet,band(wet,9.),.36);
        color=mix(vec3(luma(color)),color,1.08);
        color=mix(color,vec3(1.,.928,.78),.125+tooth+.084*salt);
        color*=vec3(1.,.98,.95)+tooth+.056*(hairs-.5);
        color-=vec3(.137,.127,.08)*edge*(1.-hairs*.78);
      } else if(style==4){
        // Graphite. Three directions of hatching on a warm sketchbook page.
        float line=(noise(p*.022)-.5)*2.75;
        float hatch=step(.71,fract((p.x+p.y*.69+line)/4.7))*smoothstep(.14,.62,1.-l);
        hatch+=step(.76,fract((p.x*.57-p.y+line)/4.2))*smoothstep(.54,.87,1.-l);
        hatch+=step(.67,fract((p.x+.21*p.y+line)/3.9))*smoothstep(.77,1.,1.-l);
        float graphite=clamp(pow(1.-l,1.4)*.62+.23*hatch+edge*.84+tooth,0.,1.);
        color=mix(vec3(.996,.965,.878),vec3(.068,.082,.113),graphite);
        color+=.115*(c-vec3(l))+.37*tooth;
      } else {
        // Risograph. Offset coral, teal and sun-coloured ink plates.
        vec3 shifted=paper(uv+vec2(2.1,-.9)*stepUV*scale);
        float cyan=clamp((1.-c.r)*1.14,0.,1.), rose=clamp(1.-shifted.g,0.,1.);
        float sun=clamp(1.-c.b,0.,1.);
        vec2 q=mat2(.86,-.5,.5,.86)*p*.265;
        cyan=mix(cyan,dots(q,.57*cyan),.37);
        rose=mix(rose,dots(vec2(p.x+p.y,p.x-p.y)*.186,.6*rose),.36);
        vec3 page=vec3(1.,.955,.827);
        color=page*mix(vec3(1.),vec3(.05,.665,.817),cyan)
          *mix(vec3(1.),vec3(1.,.136,.37),rose)*mix(vec3(1.),vec3(1.,.87,.23),sun);
        color=mix(color,vec3(.08,.073,.237),.52*edge+.32*(1.-l));
        color+=vec3(tooth);
      }
    }
    vec2 vign=uv0-.5;
    color*=1.038-.19*dot(vign,vign);
    gl_FragColor=vec4(mix(source,color,uv0.x<split?0.:amount),1.);
  }`
  window.GameArt=function(renderer){
    const cam=new T.OrthographicCamera(-1,1,1,-1,0,2)
    const pass=new T.Scene()
    this.split=0
    const u={split:{value:0},picture:{value:null},size:{value:new T.Vector2()},style:{value:0},amount:{value:1},dusk:{value:0}}
    const mat=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
      vertexShader:'varying vec2 uv0; void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:fragment})
    pass.add(new T.Mesh(new T.PlaneGeometry(2,2),mat))
    function makeTarget() {
      return new T.WebGLRenderTarget(1,1,{colorSpace:T.SRGBColorSpace,samples:renderer.capabilities.isWebGL2?4:0})
    }
    const full=makeTarget(), small=makeTarget()
    let low=false
    this.economy=()=>{low=true;full.samples=0;full.dispose()}
    this.render=(scene,camera,style,intensity=1,dusk=0,width=0,height=0,thumbnail=false)=>{
      const ratio=renderer.getPixelRatio()
      const w=width||renderer.domElement.width,h=height||renderer.domElement.height
      const target=thumbnail?small:full
      if(!thumbnail&&low&&style===0&&width===0){
        renderer.setViewport(0,0,w/ratio,h/ratio);renderer.render(scene,camera);return
      }
      target.setSize(w,h)
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
      renderer.setRenderTarget(null)
      renderer.setViewport(0,0,w/ratio,h/ratio)
      u.split.value=thumbnail?0:this.split;u.size.value.set(w,h);u.picture.value=target.texture;u.style.value=style;u.amount.value=intensity;u.dusk.value=dusk
      renderer.render(pass,cam)
    }
  }
})()
