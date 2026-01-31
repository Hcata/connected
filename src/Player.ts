import * as THREE from 'three';

export class Player {
    public group = new THREE.Group();
    public lazoDistance = 2.0;

    private maskA: THREE.Mesh;
    private maskB: THREE.Mesh;
    private core!: THREE.Mesh;
    private glowMesh!: THREE.Mesh; // Mesh para el destello del ancla

    private pivotPosition = new THREE.Vector3(0, 0, 0);
    private anchorIsA = true;

    private currentAngle = 0;
    private rotationSpeed = 1.8;
    private rotationDir = 1;
    private swapCooldown = 0;

    constructor(scene: THREE.Scene) {
        this.createCore(scene);
        this.createGlow(scene);
        const { maskA, maskB } = this.createMasks();
        this.maskA = maskA;
        this.maskB = maskB;

        this.updatePositions();
        scene.add(this.maskA, this.maskB);
        this.setupInput();
    }

    private createCore(scene: THREE.Scene) {
        const coreGeo = new THREE.IcosahedronGeometry(0.5, 2);
        const coreMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: 0x00ffcc,
            emissiveIntensity: 0.8,
            wireframe: true
        });
        this.core = new THREE.Mesh(coreGeo, coreMat);
        scene.add(this.core);
    }

    private createGlow(scene: THREE.Scene) {
        // Destello radial para el ancla activa
        const glowGeo = new THREE.PlaneGeometry(2.5, 2.5);
        const loader = new THREE.TextureLoader();
        // Crear un canvas para un gradiente radial si no tenemos textura de glow
        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext('2d')!;
        const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        gradient.addColorStop(0, 'rgba(0, 255, 204, 0.6)');
        gradient.addColorStop(1, 'rgba(0, 255, 204, 0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 64, 64);

        const glowTex = new THREE.CanvasTexture(canvas);
        const glowMat = new THREE.MeshBasicMaterial({
            map: glowTex,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        this.glowMesh = new THREE.Mesh(glowGeo, glowMat);
        scene.add(this.glowMesh);
    }

    private createMasks() {
        const loader = new THREE.TextureLoader();
        const tex01 = loader.load('/mask01.png');
        const tex02 = loader.load('/mask02.png');

        const geo = new THREE.PlaneGeometry(1.2, 1.2);

        const matA = new THREE.MeshBasicMaterial({
            map: tex01,
            transparent: true,
            alphaTest: 0.1
        });
        const matB = new THREE.MeshBasicMaterial({
            map: tex02,
            transparent: true,
            alphaTest: 0.1
        });

        const maskA = new THREE.Mesh(geo, matA);
        const maskB = new THREE.Mesh(geo, matB);
        maskA.name = "MaskA";
        maskB.name = "MaskB";

        return { maskA, maskB };
    }

    private setupInput() {
        window.addEventListener('keydown', (e) => {
            const key = e.key.toLowerCase();
            if (key === 'w') this.togglePivot();
            if (e.code === 'Space') {
                e.preventDefault();
                this.rotationDir *= -1;
            }
        });
    }

    private togglePivot() {
        if (this.swapCooldown > 0) return;
        this.anchorIsA = !this.anchorIsA;

        if (this.anchorIsA) {
            this.pivotPosition.copy(this.maskA.position);
        } else {
            this.pivotPosition.copy(this.maskB.position);
        }

        this.currentAngle = Math.atan2(
            this.core.position.y - this.pivotPosition.y,
            this.core.position.x - this.pivotPosition.x
        );

        this.swapCooldown = 0.2;
    }

    public growLazo() {
        this.lazoDistance = Math.min(this.lazoDistance + 0.05, 4.0);
    }

    private updatePositions() {
        this.core.position.set(
            this.pivotPosition.x + Math.cos(this.currentAngle) * this.lazoDistance,
            this.pivotPosition.y + Math.sin(this.currentAngle) * this.lazoDistance,
            0
        );

        if (this.anchorIsA) {
            this.maskA.position.copy(this.pivotPosition);
            this.maskB.position.set(
                this.pivotPosition.x + Math.cos(this.currentAngle) * (this.lazoDistance * 2),
                this.pivotPosition.y + Math.sin(this.currentAngle) * (this.lazoDistance * 2),
                0
            );
            this.glowMesh.position.copy(this.maskA.position);
            // Mismo tamaño para ambas
            this.maskA.scale.set(1.2, 1.2, 1);
            this.maskB.scale.set(1.2, 1.2, 1);

            (this.maskA.material as THREE.MeshBasicMaterial).opacity = 1.0;
            (this.maskB.material as THREE.MeshBasicMaterial).opacity = 0.8;
        } else {
            this.maskB.position.copy(this.pivotPosition);
            this.maskA.position.set(
                this.pivotPosition.x + Math.cos(this.currentAngle) * (this.lazoDistance * 2),
                this.pivotPosition.y + Math.sin(this.currentAngle) * (this.lazoDistance * 2),
                0
            );
            this.glowMesh.position.copy(this.maskB.position);
            // Mismo tamaño para ambas
            this.maskB.scale.set(1.2, 1.2, 1);
            this.maskA.scale.set(1.2, 1.2, 1);

            (this.maskB.material as THREE.MeshBasicMaterial).opacity = 1.0;
            (this.maskA.material as THREE.MeshBasicMaterial).opacity = 0.8;
        }

        // Animación del destello
        this.glowMesh.rotation.z += 0.05;
        this.glowMesh.scale.setScalar(1 + Math.sin(Date.now() * 0.01) * 0.1);

        // Sprites siempre "derechos" (sin rotación)
        this.maskA.rotation.z = 0;
        this.maskB.rotation.z = 0;
        this.core.rotation.z += 0.05;
    }

    public update(dt: number) {
        if (this.swapCooldown > 0) this.swapCooldown -= dt;
        this.currentAngle += (this.rotationSpeed * this.rotationDir) * dt;
        this.updatePositions();
    }

    public getMasks(): THREE.Object3D[] {
        return [this.maskA, this.maskB];
    }

    public getCorePosition(): THREE.Vector3 {
        return this.core.position;
    }
}
