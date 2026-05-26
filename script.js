/**
 * ELORA EVENTOS - Gold & Black 3D Multi-Page Engine
 */

document.addEventListener('DOMContentLoaded', () => {
  initThreeEngine();
  initUIScrollReveals();
  initCardTiltEffect();
  initTimelineProgress();
});

/* ==========================================
   1. GLOBAL STATE & THREE.JS SETUP
   ========================================== */
let threeGlobal = {
  camera: null,
  scene: null,
  renderer: null,
  sculpture: null,
  sculptureContainer: null,
  originalPositions: [],
  clock: new THREE.Clock()
};

function initThreeEngine() {
  const canvas = document.getElementById('webgl-canvas');
  if (!canvas) return;

  // Scene
  const scene = new THREE.Scene();
  threeGlobal.scene = scene;

  // Camera
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.z = 8;
  threeGlobal.camera = camera;

  // Renderer
  const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    antialias: true,
    alpha: false
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x0A0A0A, 1); // Matches CSS --bg-dark
  threeGlobal.renderer = renderer;

  // Lights
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.2);
  scene.add(ambientLight);

  // Key light with shadow mapping (creates volumetric depth)
  const dirLight = new THREE.DirectionalLight(0xffffff, 1.4);
  dirLight.position.set(10, 15, 10);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 1024;
  dirLight.shadow.mapSize.height = 1024;
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 40;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);

  // Warm Gold Fill Light (injects rich golden reflections)
  const goldFillLight = new THREE.DirectionalLight(0xD4AF37, 1.2);
  goldFillLight.position.set(-10, -5, -5);
  scene.add(goldFillLight);

  // Rim Light to highlight the edges of the sculpture
  const rimLight = new THREE.DirectionalLight(0xffffff, 0.5);
  rimLight.position.set(0, -10, 5);
  scene.add(rimLight);

  // Group container for sculpture to handle mouse tilt
  const sculptureContainer = new THREE.Group();
  scene.add(sculptureContainer);
  threeGlobal.sculptureContainer = sculptureContainer;

  // Procedural Clay / Liquid Gold Sculpture
  const geometry = new THREE.IcosahedronGeometry(2.2, 5);
  
  // Store original positions for deformation math
  const positionAttribute = geometry.attributes.position;
  const tempVertex = new THREE.Vector3();
  for (let i = 0; i < positionAttribute.count; i++) {
    tempVertex.fromBufferAttribute(positionAttribute, i);
    threeGlobal.originalPositions.push(tempVertex.clone());
  }

  // Highly reflective liquid gold material (Physical Material for clearcoat sheen)
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xD4AF37,
    roughness: 0.16,
    metalness: 0.88,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    flatShading: false
  });

  const sculpture = new THREE.Mesh(geometry, material);
  sculpture.castShadow = true;
  sculpture.receiveShadow = true;
  sculptureContainer.add(sculpture);
  threeGlobal.sculpture = sculpture;

  // Handle Resize
  window.addEventListener('resize', onWindowResize);

  // Handle Mouse Tilt (Parallax)
  let mouseX = 0, mouseY = 0;
  let targetRotationX = 0, targetRotationY = 0;

  window.addEventListener('mousemove', (e) => {
    mouseX = (e.clientX / window.innerWidth) * 2 - 1;
    mouseY = -(e.clientY / window.innerHeight) * 2 + 1;
    
    targetRotationX = mouseY * 0.35;
    targetRotationY = mouseX * 0.35;
  });

  // Handle Scroll Translate/Scale Morph
  function updateScrollTransforms() {
    const scrollY = window.scrollY;
    const viewportHeight = window.innerHeight;
    const scrollPercent = Math.min(1, scrollY / viewportHeight);
    
    // Scale down from 1 to 0.45
    const scaleFactor = 1 - (scrollPercent * 0.55);
    sculptureContainer.scale.setScalar(scaleFactor);
    
    // Push the 3D model to the right side on PC view
    if (window.innerWidth > 768) {
      sculptureContainer.position.x = scrollPercent * 3.8;
      sculptureContainer.position.y = scrollPercent * 0.5;
    } else {
      // Move down on mobile
      sculptureContainer.position.x = 0;
      sculptureContainer.position.y = -scrollPercent * 1.5;
    }
  }

  window.addEventListener('scroll', updateScrollTransforms);
  updateScrollTransforms(); // Call once initially

  // Animation Loop
  function animate() {
    requestAnimationFrame(animate);

    const time = threeGlobal.clock.getElapsedTime();
    const posAttr = geometry.attributes.position;
    const v = new THREE.Vector3();

    // 1. Morphing deformation math (creates organic liquid state)
    for (let i = 0; i < posAttr.count; i++) {
      const orig = threeGlobal.originalPositions[i];
      const wave = Math.sin(orig.x * 0.85 + time * 1.1) * 
                   Math.cos(orig.y * 0.85 + time * 0.95) * 
                   Math.sin(orig.z * 0.85 + time * 0.7) * 0.38;
                   
      v.copy(orig).normalize().multiplyScalar(2.2 + wave);
      posAttr.setXYZ(i, v.x, v.y, v.z);
    }
    posAttr.needsUpdate = true;
    geometry.computeVertexNormals();

    // 2. Infinite slow spin
    sculpture.rotation.y += 0.003;
    sculpture.rotation.x += 0.0025;

    // 3. Springy Mouse tilt (lerping)
    sculptureContainer.rotation.x += (targetRotationX - sculptureContainer.rotation.x) * 0.08;
    sculptureContainer.rotation.y += (targetRotationY - sculptureContainer.rotation.y) * 0.08;

    renderer.render(scene, camera);
  }

  animate();
}

function onWindowResize() {
  const camera = threeGlobal.camera;
  const renderer = threeGlobal.renderer;
  if (!camera || !renderer) return;

  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

/* ==========================================
   2. SCROLL REVEALS (CARDS GRID)
   ========================================== */
function initUIScrollReveals() {
  const cards = document.querySelectorAll('.showcase-card');
  if (cards.length === 0) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('revealed');
        const index = Array.from(cards).indexOf(entry.target);
        entry.target.style.transitionDelay = `${index * 0.1}s`;
      }
    });
  }, {
    root: null,
    threshold: 0.15
  });

  cards.forEach(card => observer.observe(card));
}

/* ==========================================
   3. 3D CARD HOVER TILT PARALLAX EFFECT
   ========================================== */
function initCardTiltEffect() {
  const cards = document.querySelectorAll('.showcase-card, .timeline-card, .form-card');
  
  cards.forEach(card => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left; // Mouse X coordinate within the element
      const y = e.clientY - rect.top;  // Mouse Y coordinate within the element
      
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      
      // Calculate rotation angle (max 10 degrees tilt)
      const rotX = (centerY - y) / 15;
      const rotY = (x - centerX) / 15;
      
      // Apply 3D rotation transform
      card.style.transform = `perspective(1000px) rotateX(${rotX}deg) rotateY(${rotY}deg) translateY(-5px) scale(1.025)`;
      card.style.transition = 'transform 0.05s ease';
    });
    
    card.addEventListener('mouseleave', () => {
      // Revert transformation smoothly
      card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0) scale(1)';
      card.style.transition = 'transform 0.5s ease';
    });
  });
}

/* ==========================================
   4. TIMELINE SCROLL PATH PROGRESS & NODES
   ========================================== */
function initTimelineProgress() {
  const timeline = document.querySelector('.vertical-timeline');
  const pathFill = document.querySelector('.timeline-line-fill');
  const items = document.querySelectorAll('.timeline-item');
  
  if (!timeline || !pathFill) return;

  function updateTimeline() {
    const rect = timeline.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    
    // Trigger timeline fill when the top of the path reaches 60% of viewport
    const startPoint = viewportHeight * 0.6;
    const totalHeight = rect.height;
    
    const currentScroll = startPoint - rect.top;
    let progress = (currentScroll / totalHeight) * 100;
    progress = Math.max(0, Math.min(100, progress));
    
    pathFill.style.height = `${progress}%`;

    // Activate items as they pass the 75% height trigger of screen
    items.forEach(item => {
      const itemRect = item.getBoundingClientRect();
      if (itemRect.top < viewportHeight * 0.75) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });
  }

  window.addEventListener('scroll', updateTimeline);
  updateTimeline(); // Call once initially
}
