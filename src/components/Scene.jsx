import React, { useRef, useState, useMemo, Suspense, forwardRef, useEffect } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { useVideoTexture, MeshDistortMaterial, Sphere } from '@react-three/drei'
import * as THREE from 'three'

// --- ЧАСТИЦЫ ЯДРА ---
function CoreParticles({ count = 60 }) {
  const meshRef = useRef()
  const particles = useMemo(() => {
    const temp = []
    for (let i = 0; i < count; i++) {
      const time = Math.random() * 100
      const factor = 1.5 + Math.random() * 4
      const speed = 0.01 + Math.random() / 100
      temp.push({ time, factor, speed })
    }
    return temp
  }, [count])

  const dummy = new THREE.Object3D()

  useFrame((state) => {
    particles.forEach((particle, i) => {
      let { time, factor, speed } = particle
      time = particle.time += speed
      const s = Math.cos(time) * 0.5 + 0.5
      dummy.position.set(
        Math.cos(time) * factor,
        Math.sin(time) * factor,
        Math.cos(time * 0.5) * factor
      )
      dummy.scale.set(s, s, s)
      dummy.updateMatrix()
      meshRef.current.setMatrixAt(i, dummy.matrix)
    })
    meshRef.current.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[null, null, count]}>
      <boxGeometry args={[0.1, 0.1, 0.1]} />
      <meshBasicMaterial color="#00ffcc" transparent opacity={0.6} />
    </instancedMesh>
  )
}

// --- ЦЕНТРАЛЬНОЕ ЯДРО (Агрессивное) ---
function Core({ isReady, altTheme, onThemeToggle }) {
  const meshRef = useRef()
  const materialRef = useRef()
  
  const [hovered, setHovered] = useState(false)
  const pulseRef = useRef(0) 
  const baseHueRef = useRef(0.5) 

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : 'auto'
  }, [hovered])

  const handleClick = (e) => {
    e.stopPropagation() 
    pulseRef.current = 1 // Резкий импульс
    onThemeToggle()      // Меняем тему и орбиты
  }

  useFrame((state, delta) => {
    const time = state.clock.getElapsedTime()
    
    pulseRef.current = THREE.MathUtils.lerp(pulseRef.current, 0, 0.04)

    // При наведении ядро начинает вращаться как безумное
    const rotationSpeed = hovered ? 3.0 : 0.3
    meshRef.current.rotation.z += delta * rotationSpeed
    
    // Цвет: 0.5 = бирюзовый, 0.45 = токсично-зелёный (круто смотрится на тёмно-циановом фоне)
    const targetHue = altTheme ? 0.45 : 0.5
    baseHueRef.current = THREE.MathUtils.lerp(baseHueRef.current, targetHue, 0.02)

    const hue = (Math.sin(time * 0.5) * 0.1) + baseHueRef.current
    const lightness = hovered ? 0.8 : 0.5 // При наведении становится почти белым от жара
    const color = new THREE.Color().setHSL(hue, 0.9, lightness)
    
    materialRef.current.emissive = color
    materialRef.current.color = color
    
    // АГРЕССИВНОЕ КИПЕНИЕ: distort=1.2 это очень сильное искажение, speed=15 это очень быстро
    const targetDistort = hovered ? 0.8 : 0.4
    materialRef.current.distort = THREE.MathUtils.lerp(materialRef.current.distort, targetDistort, 0.1)
    materialRef.current.speed = hovered ? 15 : 4

    const baseScale = isReady ? 2.8 : 6
    const hoverExpand = hovered ? 0.6 : 0
    const clickExpand = pulseRef.current * 3.5 // Вздутие при клике стало ещё больше
    const targetScale = baseScale + Math.sin(time * 2) * 0.1 + hoverExpand + clickExpand
    
    meshRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.1)
  })

  return (
    <group>
      <Sphere 
        ref={meshRef} 
        args={[1, 128, 128]} // Увеличил полигональность (128x128), чтобы при сильном distort не было острых "ломаных" углов
        onPointerOver={(e) => { e.stopPropagation(); setHovered(true) }}
        onPointerOut={() => setHovered(false)}
        onClick={handleClick}
      >
        <MeshDistortMaterial
          ref={materialRef}
          radius={1}
          emissiveIntensity={isReady ? 2.5 : 15}
          roughness={0.1}
          metalness={1}
        />
      </Sphere>
      <CoreParticles />
      <pointLight intensity={isReady ? 15 : 50} distance={25} color="#00ffcc" />
    </group>
  )
}

const CardContent = forwardRef(({ item, onPointerOver, onPointerOut, onClick, ...props }, ref) => {
  const isVideo = item.type === 'video'
  const videoTexture = isVideo ? useVideoTexture(item.url, { muted: true, loop: true, start: true, crossOrigin: 'anonymous' }) : null
  const imageTexture = !isVideo ? useLoader(THREE.TextureLoader, item.url, (loader) => { loader.setCrossOrigin('anonymous') }) : null
  const texture = isVideo ? videoTexture : imageTexture

  const { width, height } = useMemo(() => {
    if (isVideo && texture?.image) {
      const aspect = texture.image.videoWidth / texture.image.videoHeight || 1.77
      return { width: 4 * aspect, height: 4 }
    }
    const aspect = texture?.image ? texture.image.width / texture.image.height : 1
    return { width: 3.5 * aspect, height: 3.5 }
  }, [texture, isVideo])

  return (
    <mesh ref={ref} {...props} onPointerOver={onPointerOver} onPointerOut={onPointerOut} onClick={onClick}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} transparent side={THREE.DoubleSide} />
    </mesh>
  )
})

function Card({ item, index, total, targetRadius, isTilted, rotationOffset, isReady, explosionFactor, onSelect }) {
  const ref = useRef()
  const [hovered, setHover] = useState(false)

  const currentRadiusRef = useRef(targetRadius)
  const currentTiltRef = useRef(isTilted ? 1.3 : 0)

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : 'auto'
    return () => { document.body.style.cursor = 'auto' }
  }, [hovered])

  useFrame((state) => {
    if (ref.current) {
      currentRadiusRef.current = THREE.MathUtils.lerp(currentRadiusRef.current, targetRadius, 0.03)
      currentTiltRef.current = THREE.MathUtils.lerp(currentTiltRef.current, isTilted ? 1.3 : 0, 0.03)

      const currentAngle = (index / total) * Math.PI * 2 + rotationOffset.current;
      const effectiveRadius = currentRadiusRef.current * explosionFactor.current;
      
      const pos = new THREE.Vector3(Math.cos(currentAngle) * effectiveRadius, 0, Math.sin(currentAngle) * effectiveRadius);
      
      if (currentTiltRef.current > 0.01) {
        const tiltAxis = new THREE.Vector3(1, 0, 0).normalize();
        const quaternion = new THREE.Quaternion().setFromAxisAngle(tiltAxis, currentTiltRef.current);
        pos.applyQuaternion(quaternion);
      }
      
      ref.current.position.copy(pos);
      ref.current.position.y += Math.sin(state.clock.getElapsedTime() + index) * 0.15;
      
      ref.current.quaternion.copy(state.camera.quaternion)
      ref.current.updateMatrix()

      const s = hovered ? 1.25 : 1
      ref.current.scale.lerp(new THREE.Vector3(s, s, 1), 0.1)
    }
  })

  return (
    <Suspense fallback={null}>
      <CardContent 
        ref={ref} 
        item={item} 
        onPointerOver={() => setHover(true)} 
        onPointerOut={() => setHover(false)} 
        onClick={(e) => { e.stopPropagation(); onSelect(item) }} 
      />
    </Suspense>
  )
}

export default function Scene({ items, onSelect, isReady, altTheme, onThemeToggle }) {
  const outerRot = useRef(0)
  const innerRot = useRef(0)
  const explosionFactor = useRef(0)
  const parallaxRef = useRef()

  const videoItems = useMemo(() => items.filter(i => i.type === 'video'), [items])
  const imageItems = useMemo(() => items.filter(i => i.type !== 'video'), [items])

  useFrame((state, delta) => {
    const rotSpeedFactor = isReady ? 1 : 0.1
    outerRot.current += delta * 0.06 * rotSpeedFactor
    innerRot.current -= delta * 0.08 * rotSpeedFactor
    
    if (isReady) {
      explosionFactor.current = THREE.MathUtils.lerp(explosionFactor.current, 1, 0.02)
    }

    if (parallaxRef.current) {
      const { x, y } = state.mouse
      parallaxRef.current.rotation.y = THREE.MathUtils.lerp(parallaxRef.current.rotation.y, x * 0.1, 0.05)
      parallaxRef.current.rotation.x = THREE.MathUtils.lerp(parallaxRef.current.rotation.x, -y * 0.06, 0.05)
    }
  })

  return (
    <group ref={parallaxRef}>
      <Core isReady={isReady} altTheme={altTheme} onThemeToggle={onThemeToggle} />

      {/* ФОТО */}
      <group>
        {imageItems.map((item, i) => (
          <Card 
            key={item.id} item={item} index={i} total={imageItems.length} 
            targetRadius={altTheme ? 11 : 19} // Меняемся орбитами
            isTilted={altTheme}               // Меняемся наклоном
            rotationOffset={altTheme ? innerRot : outerRot}
            explosionFactor={explosionFactor} isReady={isReady} onSelect={onSelect} 
          />
        ))}
      </group>

      {/* ВИДЕО */}
      <group>
        {videoItems.map((item, i) => (
          <Card 
            key={item.id} item={item} index={i} total={videoItems.length} 
            targetRadius={altTheme ? 19 : 11}
            isTilted={!altTheme} 
            rotationOffset={altTheme ? outerRot : innerRot} 
            explosionFactor={explosionFactor} isReady={isReady} onSelect={onSelect} 
          />
        ))}
      </group>
    </group>
  )
}