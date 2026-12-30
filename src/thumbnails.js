// 棚に並べる機材の絵。本物の形をそのまま写して、小さく描く。
import * as THREE from 'three';

/** 描くと renderer の大きさが変わるので、呼んだ側で戻す */
export function thumbnail(renderer, environment, object) {
  const scene = new THREE.Scene();
  scene.environment = environment;
  scene.background = new THREE.Color('#5a5e68');
  const light = new THREE.DirectionalLight('#ffffff', 2.2); light.position.set(2, 5, 4);
  scene.add(new THREE.HemisphereLight('#ffffff', '#404048', 1.2), light);
  // 複製せずに（userData が循環していて複製できない）、いったんこちらへ移して描き、元へ戻す
  const parent = object.parent, was = { position: object.position.clone(), visible: object.visible };
  object.position.set(0, 0, 0); object.visible = true;
  scene.add(object);
  scene.updateMatrixWorld(true);
  const sphere = new THREE.Box3().setFromObject(object).getBoundingSphere(new THREE.Sphere());
  const camera = new THREE.PerspectiveCamera(24, 4 / 3, 0.1, 600);
  const far = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(12))) * 0.82;
  camera.position.copy(sphere.center).addScaledVector(new THREE.Vector3(0, 0.85, 0.75).normalize(), far);
  camera.lookAt(sphere.center);
  renderer.setSize(120, 90, false);
  renderer.render(scene, camera);
  const picture = document.createElement('canvas'); picture.width = 240; picture.height = 180;
  picture.getContext('2d').drawImage(renderer.domElement, 0, 0, 240, 180);
  parent.add(object);
  object.position.copy(was.position); object.visible = was.visible;
  parent.updateMatrixWorld(true);
  return picture.toDataURL();
}
