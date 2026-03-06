document.addEventListener('DOMContentLoaded', () => {
    // --- Elementos del DOM ---
    const canvas = document.getElementById('spiralCanvas');
    const ctx = canvas.getContext('2d');
    const tooltip = document.getElementById('tooltip');

    // Controles
    const sliderCount = document.getElementById('sliderCount');
    const valCount = document.getElementById('valCount');
    const sliderScale = document.getElementById('sliderScale');
    const valScale = document.getElementById('valScale');
    const sliderSpeed = document.getElementById('sliderSpeed');
    const valSpeed = document.getElementById('valSpeed');
    const btnAnimate = document.getElementById('btnAnimate');
    const btnDownload = document.getElementById('btnDownload');
    const dataTableBody = document.querySelector('#dataTable tbody');
    const canvasWrapper = document.querySelector('.canvas-wrapper');

    // --- Estado de la App ---
    let state = {
        count: parseInt(sliderCount.value),
        scale: parseInt(sliderScale.value),
        speedLevel: parseInt(sliderSpeed.value),
        animating: false,
        animationStep: 0,
        triangles: [], // Guardar datos para hover (puntos, info matemática)
        width: 0,
        height: 0
    };

    // Velocidades ajustables
    const speeds = { 1: 30, 2: 20, 3: 10, 4: 5, 5: 1 }; // frames por triángulo (1 más rápido, 30 más lento)

    // --- Redimensionamiento del Canvas ---
    function updateCanvasSize() {
        const prevDisplay = canvas.style.display;
        canvas.style.display = 'none';

        const baseW = canvasWrapper.clientWidth - 64;
        const baseH = canvasWrapper.clientHeight - 64;

        canvas.style.display = prevDisplay;

        const maxRadius = Math.sqrt(state.count + 1) * state.scale;
        const reqSize = Math.ceil(maxRadius * 2) + 40;

        state.width = Math.max(baseW, reqSize);
        state.height = Math.max(baseH, reqSize);

        canvas.width = state.width;
        canvas.height = state.height;
    }

    function resizeCanvas() {
        updateCanvasSize();
        if (!state.animating) {
            render();
        }
    }

    window.addEventListener('resize', resizeCanvas);

    // --- Matemáticas: Generar Triángulos ---
    function generateTriangles(numTriangles, currentScale) {
        state.triangles = [];
        // Origen del plano cartesiano (centro del canvas)
        const cx = state.width / 2;
        const cy = state.height / 2;

        let angle = 0; // Ángulo actual de la hipotenusa

        for (let i = 1; i <= numTriangles; i++) {
            // Cada triángulo n: cateto1 = sqrt(n) (es la hipotenusa anterior para n>1), cateto2 = 1, hipotenusa = sqrt(n+1)
            const radAnt = Math.sqrt(i);
            const radAct = Math.sqrt(i + 1);

            // Vértice 0 (Origen)
            const p0 = { x: cx, y: cy };
            // Vértice 1 (Final de la hipotenusa anterior)
            const p1 = {
                x: cx + radAnt * Math.cos(angle) * currentScale,
                y: cy - radAnt * Math.sin(angle) * currentScale
            };

            // Para el siguiente vértice, avanzamos el ángulo
            const nextAngle = angle + Math.atan(1 / radAnt);

            // Vértice 2 (Nuevo punto formando cateto perpendicular de longitud 1)
            const p2 = {
                x: cx + radAct * Math.cos(nextAngle) * currentScale,
                y: cy - radAct * Math.sin(nextAngle) * currentScale
            };

            // Determinar si la hipotenusa calculada (sqrt(i+1)) es racional
            const valInsideRoot = i + 1;
            const isRational = Math.sqrt(valInsideRoot) % 1 === 0;

            state.triangles.push({
                index: i,
                p0, p1, p2,
                rootVal: valInsideRoot,
                isRational,
                exact: `&radic;${valInsideRoot}`, // Símbolo html de raíz para la tabla
                decimal: Math.sqrt(valInsideRoot).toFixed(4)
            });

            angle = nextAngle;
        }
    }

    // --- Renderizado ---
    function drawTriangle(t, alpha = 1) {
        ctx.beginPath();
        ctx.moveTo(t.p0.x, t.p0.y);
        ctx.lineTo(t.p1.x, t.p1.y);
        ctx.lineTo(t.p2.x, t.p2.y);
        ctx.closePath();

        // Color basado en HSL, rotando el hue según el índice
        const hue = (t.index * 15) % 360;
        ctx.fillStyle = `hsla(${hue}, 70%, 55%, ${alpha})`;
        ctx.fill();

        ctx.strokeStyle = `rgba(30, 41, 59, ${max(0.2, alpha)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    // Funcion auxiliar para max (evitar negativos en rgba alpha a veces si hay glitches)
    function max(a, b) { return a > b ? a : b; }

    function renderOrigin() {
        const cx = state.width / 2;
        const cy = state.height / 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#ef4444'; // Punto rojo para origen
        ctx.fill();
    }

    function renderAll() {
        ctx.clearRect(0, 0, state.width, state.height);
        generateTriangles(state.count, state.scale);

        state.triangles.forEach(t => drawTriangle(t));
        renderOrigin();
        updateTable();
    }

    function render() {
        if (state.animating) return;
        renderAll();
    }

    // --- Animación ---
    let animRequest;
    let frameCount = 0;

    function animateLoop() {
        if (!state.animating) return;

        ctx.clearRect(0, 0, state.width, state.height);

        // Dibujamos los triángulos completos hasta el paso actual
        for (let i = 0; i < state.animationStep; i++) {
            drawTriangle(state.triangles[i]);
        }
        renderOrigin();

        // Lógica de frames para ralentizar
        frameCount++;
        const targetFrames = speeds[state.speedLevel];

        if (frameCount >= targetFrames) {
            frameCount = 0;
            state.animationStep++;
            // Actualizar tabla paso a paso
            updateTable(state.animationStep);
        }

        if (state.animationStep < state.count) {
            animRequest = requestAnimationFrame(animateLoop);
        } else {
            // Fin de la animación
            state.animating = false;
            btnAnimate.textContent = 'Animar Construcción';
            btnAnimate.disabled = false;
        }
    }

    function startAnimation() {
        if (state.animating) return;

        // Preparar
        state.animating = true;
        state.animationStep = 0;
        frameCount = 0;
        btnAnimate.textContent = 'Animando...';
        btnAnimate.disabled = true;

        generateTriangles(state.count, state.scale);
        updateTable(0); // Vaciar tabla

        animateLoop();
    }

    // --- UI y Tabla ---
    function updateTable(limit = state.count) {
        dataTableBody.innerHTML = '';
        for (let i = 0; i < limit; i++) {
            const t = state.triangles[i];
            if (!t) continue;
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${t.index}</td>
                <td>1</td>
                <td>${t.exact} ${t.isRational ? ' (=' + Math.sqrt(t.rootVal) + ')' : ''}</td>
                <td>${t.decimal}</td>
            `;
            dataTableBody.appendChild(tr);
        }
        // Auto-scroll al final durante animación
        const tableCont = document.querySelector('.table-container');
        if (state.animating) {
            tableCont.scrollTop = tableCont.scrollHeight;
        }
    }

    function getSpeedLabel(val) {
        const labels = { 1: 'Muy Lenta', 2: 'Lenta', 3: 'Media', 4: 'Rápida', 5: 'Muy Rápida' };
        return labels[val];
    }

    // --- Event Listeners Controles ---
    sliderCount.addEventListener('input', (e) => {
        valCount.textContent = e.target.value;
        state.count = parseInt(e.target.value);
        updateCanvasSize();
        if (!state.animating) render();
    });

    sliderScale.addEventListener('input', (e) => {
        valScale.textContent = e.target.value;
        state.scale = parseInt(e.target.value);
        updateCanvasSize();
        if (!state.animating) render();
    });

    sliderSpeed.addEventListener('input', (e) => {
        valSpeed.textContent = getSpeedLabel(e.target.value);
        state.speedLevel = parseInt(e.target.value);
    });

    btnAnimate.addEventListener('click', () => {
        cancelAnimationFrame(animRequest);
        startAnimation();
    });

    btnDownload.addEventListener('click', () => {
        // Redibujar temporalmente un fondo blanco para el PNG (sino es transparente)
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = canvas.width;
        tempCanvas.height = canvas.height;
        const tCtx = tempCanvas.getContext('2d');

        tCtx.fillStyle = '#ffffff';
        tCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
        tCtx.drawImage(canvas, 0, 0);

        const dataURL = tempCanvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.download = `espiral_teodoro_${state.count}.png`;
        link.href = dataURL;
        link.click();
    });

    // --- Interacción: Hover (Raycasting) ---
    function isPointInTriangle(pt, p0, p1, p2) {
        function sign(p1, p2, p3) {
            return (p1.x - p3.x) * (p2.y - p3.y) - (p2.x - p3.x) * (p1.y - p3.y);
        }
        const d1 = sign(pt, p0, p1);
        const d2 = sign(pt, p1, p2);
        const d3 = sign(pt, p2, p0);

        const has_neg = (d1 < 0) || (d2 < 0) || (d3 < 0);
        const has_pos = (d1 > 0) || (d2 > 0) || (d3 > 0);

        return !(has_neg && has_pos);
    }

    function handlePointer(e) {
        if (state.animating) {
            tooltip.classList.add('hidden');
            return;
        }

        const rect = canvas.getBoundingClientRect();
        // Coordenadas relativas considerando posible escala CSS vs resolución real
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;

        // Soporte para touch o mouse
        let clientX = e.clientX;
        let clientY = e.clientY;
        if (e.touches && e.touches.length > 0) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else if (e.type === 'touchend') {
            tooltip.classList.add('hidden');
            return;
        }

        const pt = {
            x: (clientX - rect.left) * scaleX,
            y: (clientY - rect.top) * scaleY
        };

        // Buscar el triángulo sobre el que estamos (del último al primero para atrapar arriba)
        let found = null;
        for (let i = state.triangles.length - 1; i >= 0; i--) {
            const t = state.triangles[i];
            if (isPointInTriangle(pt, t.p0, t.p1, t.p2)) {
                found = t;
                break;
            }
        }

        if (found) {
            // Posicionar tooltip en pantalla
            tooltip.style.left = `${clientX}px`;
            tooltip.style.top = `${clientY}px`;

            const mathStr = `&radic;${found.rootVal}`;
            const eqStr = found.isRational ? ` = ${Math.sqrt(found.rootVal)}` : '';
            const typeStr = found.isRational ? '<span class="rational">Racional</span>' : '<span class="irrational">Irracional</span>';

            tooltip.innerHTML = `
                <span class="math">h = ${mathStr}${eqStr}</span>
                Naturaleza: ${typeStr}
            `;
            tooltip.classList.remove('hidden');
        } else {
            tooltip.classList.add('hidden');
        }
    }

    canvas.addEventListener('mousemove', handlePointer);
    canvas.addEventListener('mouseleave', () => tooltip.classList.add('hidden'));

    // Soporte Touch
    canvas.addEventListener('touchstart', handlePointer, { passive: true });
    canvas.addEventListener('touchmove', handlePointer, { passive: true });
    canvas.addEventListener('touchend', handlePointer);


    // --- Inicialización ---
    // Pequeño delay para asegurar que el DOM y CSS han calculado el layout final 
    setTimeout(() => {
        resizeCanvas();
        valSpeed.textContent = getSpeedLabel(state.speedLevel);
    }, 10);
});
