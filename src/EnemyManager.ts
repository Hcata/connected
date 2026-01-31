import * as THREE from 'three';

type EnemyType = 'SLIME' | 'LANZADOR' | 'MORTERO';

interface WaveConfig {
    slimes: number;
    lanzadores: number;
    morteros: number;
}

class Enemy {
    public mesh: THREE.Mesh;
    public type: EnemyType;
    private speed: number;
    private shootTimer = 0;
    private targetDistance: number;

    constructor(type: EnemyType, position: THREE.Vector3, scene: THREE.Scene) {
        this.type = type;
        this.mesh = this.createMesh(type);
        this.mesh.position.copy(position);
        scene.add(this.mesh);

        switch (type) {
            case 'SLIME':
                this.speed = 1.2;
                this.targetDistance = 0;
                break;
            case 'LANZADOR':
                this.speed = 1.5;
                this.targetDistance = 5;
                break;
            case 'MORTERO':
                this.speed = 0.8;
                this.targetDistance = 12;
                break;
        }
    }

    private createMesh(type: EnemyType): THREE.Mesh {
        let geo: THREE.BufferGeometry;
        let color: number;

        switch (type) {
            case 'SLIME':
                geo = new THREE.SphereGeometry(0.3, 8, 8);
                color = 0xff4444;
                break;
            case 'LANZADOR':
                geo = new THREE.ConeGeometry(0.3, 0.6, 6);
                color = 0xff8844;
                break;
            case 'MORTERO':
                geo = new THREE.OctahedronGeometry(0.4);
                color = 0xffaa00;
                break;
        }

        const mat = new THREE.MeshStandardMaterial({
            color,
            emissive: color,
            emissiveIntensity: 1
        });

        return new THREE.Mesh(geo, mat);
    }

    public update(dt: number, scene: THREE.Scene, corePos: THREE.Vector3): Projectile | null {
        const distToCore = this.mesh.position.distanceTo(corePos);
        const dir = new THREE.Vector3().subVectors(corePos, this.mesh.position).normalize();

        if (this.type === 'SLIME') {
            // Directo al centro
            this.mesh.position.add(dir.multiplyScalar(this.speed * dt));
        }
        else if (this.type === 'LANZADOR') {
            // FASE 1: Buscar al jugador hasta estar en rango
            if (distToCore > this.targetDistance) {
                this.mesh.position.add(dir.multiplyScalar(this.speed * dt));
            }
            // FASE 2: Estático y dispara
            else {
                this.shootTimer += dt;
                if (this.shootTimer > 2.0) { // Cadencia de disparo
                    this.shootTimer = 0;
                    return new Projectile(this.mesh.position.clone(), corePos, scene, 3.5);
                }
            }
        }
        else if (this.type === 'MORTERO') {
            // El mortero se detiene mucho más lejos y dispara proyectiles lentos
            if (distToCore > this.targetDistance) {
                this.mesh.position.add(dir.multiplyScalar(this.speed * dt));
            } else {
                this.shootTimer += dt;
                if (this.shootTimer > 4.5) {
                    this.shootTimer = 0;
                    return new Projectile(this.mesh.position.clone(), corePos, scene, 2.2);
                }
            }
        }

        return null;
    }
}

class Projectile {
    public mesh: THREE.Mesh;
    private velocity: THREE.Vector3;

    constructor(position: THREE.Vector3, targetPos: THREE.Vector3, scene: THREE.Scene, speed: number) {
        const geo = new THREE.SphereGeometry(0.15, 8, 8);
        const mat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });
        this.mesh = new THREE.Mesh(geo, mat);
        this.mesh.position.copy(position);

        const dir = new THREE.Vector3().subVectors(targetPos, position).normalize();
        this.velocity = dir.multiplyScalar(speed);

        scene.add(this.mesh);
    }

    public update(dt: number) {
        this.mesh.position.add(this.velocity.clone().multiplyScalar(dt));
    }
}

export class EnemyManager {
    private enemies: Enemy[] = [];
    private projectiles: Projectile[] = [];
    private particles: THREE.Points[] = [];
    private currentWave = 0;
    private waveConfig: WaveConfig[] = [
        { slimes: 5, lanzadores: 0, morteros: 0 },
        { slimes: 8, lanzadores: 2, morteros: 0 },
        { slimes: 10, lanzadores: 3, morteros: 1 },
    ];

    private spawnTimer = 0;
    private enemiesSpawned = 0;
    private scene: THREE.Scene;

    constructor(scene: THREE.Scene) {
        this.scene = scene;
    }

    public update(
        dt: number,
        playerMasks: THREE.Object3D[],
        corePos: THREE.Vector3,
        onKill: () => void,
        onGameOver: () => void
    ) {
        const wave = this.waveConfig[this.currentWave] || this.generateInfiniteWave();

        // Spawn logic
        const totalEnemies = wave.slimes + wave.lanzadores + wave.morteros;
        this.spawnTimer += dt;

        if (this.enemiesSpawned < totalEnemies && this.spawnTimer > 0.8) {
            this.spawnNextEnemy(wave, corePos);
            this.spawnTimer = 0;
            this.enemiesSpawned++;
        }

        // Update enemies
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const enemy = this.enemies[i];
            const newProj = enemy.update(dt, this.scene, corePos);

            if (newProj) this.projectiles.push(newProj);

            // Core collision
            if (enemy.mesh.position.distanceTo(corePos) < 0.6) {
                onGameOver();
                return;
            }

            // Mask collision
            for (const mask of playerMasks) {
                const maskPos = new THREE.Vector3();
                mask.getWorldPosition(maskPos);

                if (enemy.mesh.position.distanceTo(maskPos) < 0.7) {
                    this.createExplosion(enemy.mesh.position);
                    this.scene.remove(enemy.mesh);
                    this.enemies.splice(i, 1);
                    onKill();
                    break;
                }
            }
        }

        // Update projectiles
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const proj = this.projectiles[i];
            proj.update(dt);

            // Core collision
            if (proj.mesh.position.distanceTo(corePos) < 0.6) {
                onGameOver();
                return;
            }

            // Mask collision
            for (const mask of playerMasks) {
                const maskPos = new THREE.Vector3();
                mask.getWorldPosition(maskPos);

                if (proj.mesh.position.distanceTo(maskPos) < 0.5) {
                    this.createExplosion(proj.mesh.position);
                    this.scene.remove(proj.mesh);
                    this.projectiles.splice(i, 1);
                    break;
                }
            }
        }

        // Update particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            const mat = p.material as THREE.PointsMaterial;
            mat.opacity -= dt * 2;
            p.scale.multiplyScalar(1 + dt);

            if (mat.opacity <= 0) {
                this.scene.remove(p);
                this.particles.splice(i, 1);
            }
        }

        // Check wave completion
        if (this.enemiesSpawned >= totalEnemies && this.enemies.length === 0) {
            this.nextWave();
        }
    }

    private spawnNextEnemy(wave: WaveConfig, corePos: THREE.Vector3) {
        let type: EnemyType;

        const remaining = {
            slimes: wave.slimes - this.enemies.filter(e => e.type === 'SLIME').length,
            lanzadores: wave.lanzadores - this.enemies.filter(e => e.type === 'LANZADOR').length,
            morteros: wave.morteros - this.enemies.filter(e => e.type === 'MORTERO').length
        };

        const rand = Math.random();
        if (remaining.morteros > 0 && rand < 0.2) type = 'MORTERO';
        else if (remaining.lanzadores > 0 && rand < 0.5) type = 'LANZADOR';
        else type = 'SLIME';

        const angle = Math.random() * Math.PI * 2;
        const distance = 20;
        const pos = new THREE.Vector3(
            corePos.x + Math.cos(angle) * distance,
            corePos.y + Math.sin(angle) * distance,
            0
        );

        this.enemies.push(new Enemy(type, pos, this.scene));
    }

    private generateInfiniteWave(): WaveConfig {
        const multiplier = Math.max(0, this.currentWave - 2);
        return {
            slimes: 10 + multiplier * 3,
            lanzadores: 4 + multiplier * 2,
            morteros: 1 + Math.floor(multiplier / 3)
        };
    }

    private createExplosion(pos: THREE.Vector3) {
        const geo = new THREE.BufferGeometry();
        const positions = new Float32Array(15 * 3);

        for (let i = 0; i < 15; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 0.6;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 0.6;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
        }

        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const mat = new THREE.PointsMaterial({ color: 0xff4444, size: 0.15, transparent: true });
        const points = new THREE.Points(geo, mat);
        points.position.copy(pos);
        this.scene.add(points);
        this.particles.push(points);
    }

    private nextWave() {
        this.currentWave++;
        this.enemiesSpawned = 0;
    }

    public getCurrentWave() { return this.currentWave + 1; }
}
