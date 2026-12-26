import { DepthTexture, HalfFloatType, type PerspectiveCamera, type Scene, ShaderMaterial, type Texture, Vector2, WebGLRenderTarget, type WebGLRenderer } from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'

const pass = (uniforms: ShaderMaterial['uniforms'], main: string) =>
  new ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4( position.xy, 0., 1. ); }',
    fragmentShader: `
      varying vec2 at;
      uniform sampler2D picture, depth;
      uniform vec2 size;
      uniform float near, far, focus, band, blur;
      float away( vec2 uv ) { float z = texture2D( depth, uv ).x * 2. - 1.; return 2. * near * far / ( far + near - z * ( far - near ) ); }
      // The size of a point of light, in pixels of a picture that is 1000 high
      float circle( float z ) { return clamp( max( abs( z - focus ) / max( z, focus ) - band, 0. ) * blur, 0., 22. ); }
      vec3 light( vec2 uv ) { return min( texture2D( picture, uv ).rgb, vec3( 9. ) ); }
      ${main}`,
    depthTest: false,
    depthWrite: false,
  })

/** Draws the scene, blurs what is not in focus, and darkens the corners */
class Lens extends Pass {
  /** Metres from the camera to what is sharp */
  focus = 10
  /** How strong the blur is. 0 leaves it out. */
  blur = 0
  /** How much in front of and behind it stays sharp, as a share of its distance */
  band = 0
  private readonly scene: Scene
  private readonly camera: PerspectiveCamera
  private readonly target: WebGLRenderTarget
  /** The blur is soft anyway, so a small picture is enough for it */
  private readonly soft = new WebGLRenderTarget(4, 4, { type: HalfFloatType })
  private readonly shared = { picture: { value: null as Texture | null }, depth: { value: null as Texture | null }, size: { value: new Vector2() }, near: { value: 0.1 }, far: { value: 100 }, focus: { value: 10 }, band: { value: 0 }, blur: { value: 0 } }
  private readonly gather = new FullScreenQuad(pass(this.shared, `
    void main() {
      float here = away( at );
      float mine = circle( here );
      vec3 sum = light( at );
      float total = 1., front = 0.;
      vec2 pixel = vec2( size.y / size.x, 1. ) / 1000.;
      float start = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ) * 6.283;
      for ( float i = 1.; i < 96.; i ++ ) {
        float r = sqrt( ( i - fract( start * 3. ) ) / 96. ) * 24.;
        float a = i * 2.39996 + start;
        vec2 there = at + vec2( cos( a ), sin( a ) ) * r * pixel;
        float z = away( there );
        float spread = circle( z );
        // What is sharp in front does not get the blur of what is behind it
        if ( z > here ) spread = min( spread, mine * 1.2 );
        float w = smoothstep( r - 2., r + 2., spread );
        if ( z < here - .05 && spread > 2. ) front += w;
        sum += light( there ) * w;
        total += w;
      }
      gl_FragColor = vec4( sum / total, clamp( max( mine / 3., front / 32. ), 0., 1. ) );
    }`))
  private readonly lay = new FullScreenQuad(pass({ ...this.shared, soft: { value: this.soft.texture } }, `
    uniform sampler2D soft;
    void main() {
      vec3 sum = light( at );
      if ( blur > 0. ) {
        // Takes the grain out of the blur
        vec2 step = 2.4 / size;
        vec4 other = texture2D( soft, at ) * .16;
        for ( float i = 0.; i < 12.; i ++ ) other += texture2D( soft, at + vec2( cos( i * 2.618 ), sin( i * 2.618 ) ) * step * ( i < 6. ? 1. : 2.3 ) ) * .07;
        sum = mix( sum, other.rgb, other.a );
      }
      sum *= 1. - smoothstep( .3, .85, length( ( at - .5 ) * vec2( 1., .9 ) ) ) * .62;
      gl_FragColor = vec4( sum, 1. );
    }`))
  constructor(scene: Scene, camera: PerspectiveCamera) {
    super()
    this.scene = scene
    this.camera = camera
    this.target = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4, depthTexture: new DepthTexture(4, 4) })
  }
  override setSize(width: number, height: number) {
    this.target.setSize(width, height)
    const small = Math.min(0.5, 640 / height)
    this.soft.setSize(Math.ceil(width * small), Math.ceil(height * small))
    this.shared.size.value.set(width, height)
  }
  override render(renderer: WebGLRenderer, write: WebGLRenderTarget) {
    renderer.setRenderTarget(this.target)
    renderer.render(this.scene, this.camera)
    const { shared } = this
    shared.picture.value = this.target.texture
    shared.depth.value = this.target.depthTexture
    shared.near.value = this.camera.near
    shared.far.value = this.camera.far
    shared.focus.value = this.focus
    shared.band.value = this.band
    shared.blur.value = this.blur
    if (this.blur > 0) {
      renderer.setRenderTarget(this.soft)
      this.gather.render(renderer)
    }
    renderer.setRenderTarget(write)
    this.lay.render(renderer)
  }
}

export function createLens(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera) {
  const composer = new EffectComposer(renderer, new WebGLRenderTarget(4, 4, { type: HalfFloatType }))
  const lens = new Lens(scene, camera)
  const bloom = new UnrealBloomPass(new Vector2(4, 4), 0.42, 0.6, 1.15)
  composer.addPass(lens)
  composer.addPass(bloom)
  composer.addPass(new OutputPass())
  return {
    composer, lens, bloom,
    /** Every pixel for the picture, and fewer for the light around lamps, where nobody can tell */
    size(width: number, height: number, sharp: number) {
      composer.setPixelRatio(sharp)
      composer.setSize(width, height)
      const small = Math.min(sharp, 1)
      bloom.setSize(width * small, height * small)
    },
  }
}
