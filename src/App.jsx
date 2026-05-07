import React, { useState, useEffect, Suspense, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber' 
import { OrbitControls, Float, Points, PointMaterial } from '@react-three/drei'
import { createClient } from '@supabase/supabase-js'
import * as THREE from 'three'
import { EffectComposer, Bloom, Noise, Vignette } from '@react-three/postprocessing'
import Scene from './components/Scene'

// --- ИНИЦИАЛИЗАЦИЯ SUPABASE ---
const supabaseUrl = 'https://umduatjtlbvfffigexov.supabase.co'
const supabaseKey = 'sb_publishable_W3SNPKp_mAcqGxv3To4pmw_xZWVk83s'
const supabase = createClient(supabaseUrl, supabaseKey)

// --- БЕЗОПАСНЫЕ SVG ИКОНКИ ---
const IgIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
  </svg>
)

const LiIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"></path>
    <rect x="2" y="9" width="4" height="12"></rect>
    <circle cx="4" cy="4" r="2"></circle>
  </svg>
)

const CloseIcon = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18"></line>
    <line x1="6" y1="6" x2="18" y2="18"></line>
  </svg>
)

// --- ФОНОВАЯ ПЫЛЬ ---
function DustParticles({ count = 600 }) {
  const pointsRef = useRef()
  const positions = useMemo(() => {
    const pos = new Float32Array(count * 3)
    for (let i = 0; i < count * 3; i++) {
      pos[i] = (Math.random() - 0.5) * 85
    }
    return pos
  }, [count])

  useFrame((state) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y = state.clock.getElapsedTime() * 0.01
    }
  })

  return (
    <Points ref={pointsRef} positions={positions} stride={3} frustumCulled={false}>
      <PointMaterial 
        transparent 
        color="#ffffff" 
        size={0.08} /* УВЕЛИЧИЛИ РАЗМЕР ПЫЛИ */
        sizeAttenuation={true} 
        depthWrite={false} 
        opacity={0.5} /* УВЕЛИЧИЛИ ЯРКОСТЬ ПЫЛИ */
        blending={THREE.AdditiveBlending} 
      />
    </Points>
  )
}

export default function App() {
  const [items, setItems] = useState([])
  const [selected, setSelected] = useState(null)
  const [isReady, setIsReady] = useState(false)
  const [showGallery, setShowGallery] = useState(false)
  
  const [altTheme, setAltTheme] = useState(false)

  useEffect(() => {
    const fetchItems = async () => {
      const { data } = await supabase.from('gallery').select('*')
      if (data) {
        setItems(data.filter(i => i && i.url))
        setTimeout(() => setIsReady(true), 800)
      }
    }
    fetchItems()
  }, [])

  const bgColor = altTheme ? '#011a1a' : '#000000'

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative', background: bgColor, transition: 'background 1.5s ease-in-out' }}>
      
      <div className="social-links">
        <a href="https://instagram.com/danya_fobe" target="_blank" rel="noreferrer" className="social-btn"><IgIcon /></a>
        <a href="https://www.linkedin.com/in/danya-ivanov-85b04521a/" target="_blank" rel="noreferrer" className="social-btn"><LiIcon /></a>
      </div>

      <Canvas 
        camera={{ position: [0, 8, 55], fov: 45 }} 
        gl={{ antialias: false, powerPreference: "high-performance" }}
      >
        <fog attach="fog" args={[bgColor, 30, 95]} />
        <ambientLight intensity={0.6} />
        
        <Suspense fallback={null}>
          <Float speed={1} rotationIntensity={0.1} floatIntensity={0.3}>
            <DustParticles />
            {items.length > 0 && (
              <Scene 
                items={items} 
                isReady={isReady} 
                altTheme={altTheme} 
                onThemeToggle={() => setAltTheme(!altTheme)} 
                onSelect={(item) => setSelected(item)} 
              />
            )}
          </Float>

          <EffectComposer disableNormalPass>
            <Bloom luminanceThreshold={0.3} mipmapBlur intensity={1.875} radius={0.5} />
            <Noise opacity={0.05} />
            <Vignette eskil={false} offset={0.1} darkness={1.1} />
          </EffectComposer>
        </Suspense>

        <OrbitControls 
          enableZoom={true} 
          enablePan={false} 
          minDistance={20} 
          maxDistance={90} 
          makeDefault 
        />
      </Canvas>

      <button onClick={() => setShowGallery(true)} className="ui-btn-gallery">Gallery</button>

      {selected && (
        <div className="lightbox" onClick={() => setSelected(null)}>
          <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
            {selected.type === 'video' ? <video src={selected.url} controls autoPlay loop /> : <img src={selected.url} alt="" />}
          </div>
          <button className="close-btn-light" onClick={() => setSelected(null)}>
            <CloseIcon size={40} />
          </button>
        </div>
      )}

      {showGallery && (
        <div className="gallery-overlay">
          <button onClick={() => setShowGallery(false)} className="close-btn"><CloseIcon size={30}/></button>
          <div className="gallery-grid">
            {items.map((item) => (
              <div key={item.id} className="grid-card" onClick={() => { setSelected(item); setShowGallery(false); }}>
                {item.type === 'video' ? (
                  <div className="video-placeholder">VIDEO</div>
                ) : (
                  <img src={item.url} alt="" />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <style>{`
        .social-links { position: fixed; top: 30px; left: 30px; display: flex; gap: 12px; z-index: 100; }
        .social-btn { background: rgba(255,255,255,0.05); backdrop-filter: blur(10px); border: 1px solid rgba(255,255,255,0.2); color: white; width: 48px; height: 48px; border-radius: 12px; display: flex; align-items: center; justify-content: center; transition: 0.3s; cursor: pointer; text-decoration: none; font-size: 11px; font-weight: bold; }
        .social-btn:hover { background: white; color: black; transform: translateY(-2px); }
        .ui-btn-gallery { position: fixed; bottom: 30px; right: 30px; background: rgba(255,255,255,0.05); backdrop-filter: blur(10px); border: 1px solid rgba(255,255,255,0.2); color: white; padding: 15px 35px; border-radius: 50px; cursor: pointer; font-weight: 500; z-index: 100; transition: 0.3s; }
        .ui-btn-gallery:hover { background: white; color: black; }
        .lightbox { position: fixed; inset: 0; background: rgba(0,0,0,0.98); display: flex; align-items: center; justify-content: center; z-index: 10000; }
        .lightbox-content img, .lightbox-content video { max-width: 90vw; max-height: 85vh; object-fit: contain; box-shadow: 0 0 50px rgba(0,0,0,0.5); border-radius: 4px; }
        .close-btn-light { position: absolute; top: 30px; right: 30px; background: none; border: none; color: white; cursor: pointer; }
        .gallery-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.95); z-index: 2000; padding: 100px 40px; overflow-y: auto; backdrop-filter: blur(10px); }
        .gallery-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 20px; max-width: 1400px; margin: 0 auto; }
        .grid-card { aspect-ratio: 16/9; background: #0a0a0a; border: 1px solid #1a1a1a; border-radius: 12px; overflow: hidden; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: 0.3s; }
        .grid-card:hover { border-color: #333; transform: scale(1.02); }
        .grid-card img { width: 100%; height: 100%; object-fit: cover; opacity: 0.7; transition: 0.3s; }
        .grid-card:hover img { opacity: 1; }
        .video-placeholder { color: white; font-weight: bold; letter-spacing: 2px; opacity: 0.5; }
        .close-btn { position: fixed; top: 30px; right: 30px; background: none; border: none; color: white; cursor: pointer; }
      `}</style>
    </div>
  )
}