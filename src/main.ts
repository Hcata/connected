import * as THREE from 'three';
import { Player } from './Player';
import { EnemyManager } from './EnemyManager';

class Game {
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private frustumSize = 25;
  private renderer: THREE.WebGLRenderer;
  private player: Player;
  private enemyManager: EnemyManager;
  private clock: THREE.Clock;
  private isPlaying = false;
  private isGameOver = false;
  private score = 0;

  constructor() {
    this.scene = new THREE.Scene();
    const aspect = window.innerWidth / window.innerHeight;
    this.camera = new THREE.OrthographicCamera(
      -this.frustumSize * aspect / 2,
      this.frustumSize * aspect / 2,
      this.frustumSize / 2,
      -this.frustumSize / 2,
      0.1,
      1000
    );
    this.camera.position.z = 20;

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(window.devicePixelRatio);
    document.getElementById('app')?.appendChild(this.renderer.domElement);

    // Enhanced Lighting
    const ambientLight = new THREE.AmbientLight(0x404040, 0.8);
    this.scene.add(ambientLight);

    const pointLight = new THREE.PointLight(0x00ffcc, 15, 30);
    pointLight.position.set(0, 0, 2);
    this.scene.add(pointLight);

    const topLight = new THREE.DirectionalLight(0xffffff, 2);
    topLight.position.set(5, 10, 5);
    this.scene.add(topLight);

    this.createStarfield();

    this.player = new Player(this.scene);
    this.enemyManager = new EnemyManager(this.scene);
    this.clock = new THREE.Clock();

    window.addEventListener('resize', () => this.onWindowResize());

    // UI Events
    document.getElementById('start-button')?.addEventListener('click', () => this.startGame());
    document.getElementById('restart-button')?.addEventListener('click', () => location.reload());

    this.animate();
  }

  private startGame() {
    this.isPlaying = true;
    const menu = document.getElementById('start-menu');
    const ui = document.getElementById('ui');
    if (menu) menu.style.display = 'none';
    if (ui) ui.style.display = 'block';
    this.updateUI();
  }

  private onWindowResize() {
    const aspect = window.innerWidth / window.innerHeight;
    this.camera.left = -this.frustumSize * aspect / 2;
    this.camera.right = this.frustumSize * aspect / 2;
    this.camera.top = this.frustumSize / 2;
    this.camera.bottom = -this.frustumSize / 2;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  private animate() {
    requestAnimationFrame(() => this.animate());

    const deltaTime = this.clock.getDelta();
    if (!this.isPlaying || this.isGameOver) {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this.player.update(deltaTime);

    // CÁMARA SIGUE AL NÚCLEO
    const corePos = this.player.getCorePosition();
    this.camera.position.lerp(new THREE.Vector3(corePos.x, corePos.y, 20), 0.1);

    this.enemyManager.update(
      deltaTime,
      this.player.getMasks(),
      corePos,
      () => this.onKill(),
      () => this.gameOver()
    );

    this.renderer.render(this.scene, this.camera);
  }

  private onKill() {
    this.score += 10;
    this.player.growLazo();
    this.updateUI();
  }

  private updateUI() {
    const waveDisplay = document.getElementById('wave-display');
    const scoreDisplay = document.getElementById('score-display');

    if (waveDisplay) waveDisplay.innerText = `WAVE: ${this.enemyManager.getCurrentWave()}`;
    if (scoreDisplay) scoreDisplay.innerText = `SCORE: ${this.score}`;
  }

  private gameOver() {
    if (this.isGameOver) return;
    this.isGameOver = true;

    const screen = document.getElementById('game-over');
    const finalScoreDisplay = document.getElementById('final-score');

    if (screen) screen.style.display = 'block';
    if (finalScoreDisplay) finalScoreDisplay.innerText = `PUNTUACIÓN FINAL: ${this.score}`;
  }

  private createStarfield() {
    const starGeometry = new THREE.BufferGeometry();
    const starMaterial = new THREE.PointsMaterial({ color: 0xffffff, size: 0.05 });
    const starPositions = new Float32Array(3000);
    for (let i = 0; i < 3000; i++) {
      starPositions[i] = (Math.random() - 0.5) * 100;
    }
    starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(starGeometry, starMaterial);
    this.scene.add(stars);
  }
}

new Game();
