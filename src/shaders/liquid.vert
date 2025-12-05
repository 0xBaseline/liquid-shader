uniform float uTime;
uniform float uFlowSpeed;
uniform float uTurbulence;
uniform float uThickness;
uniform float uWaveAmount;

varying vec3 vNormal;
varying vec3 vPosition;
varying vec3 vViewPosition;
varying float vFlowPosition;
varying float vDisplacement;

// Simplex 3D noise
vec4 permute(vec4 x) { return mod(((x*34.0)+1.0)*x, 289.0); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
    const vec2 C = vec2(1.0/6.0, 1.0/3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);

    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);

    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;

    i = mod(i, 289.0);
    vec4 p = permute(permute(permute(
        i.z + vec4(0.0, i1.z, i2.z, 1.0))
        + i.y + vec4(0.0, i1.y, i2.y, 1.0))
        + i.x + vec4(0.0, i1.x, i2.x, 1.0));

    float n_ = 1.0/7.0;
    vec3 ns = n_ * D.wyz - D.xzx;

    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);

    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);

    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);

    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);

    vec4 s0 = floor(b0)*2.0 + 1.0;
    vec4 s1 = floor(b1)*2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));

    vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;

    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);

    vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;

    vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}

void main() {
    vec3 pos = position;

    // Flow time offset based on x position (left to right)
    float flowTime = uTime * uFlowSpeed;
    float flowOffset = pos.x * 2.0 - flowTime;
    vFlowPosition = flowOffset;

    // Main wave motion along the stream path
    float wave1 = sin(pos.x * 4.0 - flowTime * 2.0) * uWaveAmount * 0.3;
    float wave2 = sin(pos.x * 7.0 - flowTime * 3.0) * uWaveAmount * 0.15;
    float wave3 = cos(pos.x * 3.0 - flowTime * 1.5) * uWaveAmount * 0.2;

    // Apply waves to y and z
    pos.y += wave1 + wave2;
    pos.z += wave3;

    // Turbulent noise displacement
    vec3 noisePos = vec3(pos.x * 2.0 - flowTime, pos.y * 3.0, pos.z * 3.0);
    float n1 = snoise(noisePos);
    float n2 = snoise(noisePos * 2.0 + 100.0) * 0.5;
    float n3 = snoise(noisePos * 4.0 + 200.0) * 0.25;

    float noise = (n1 + n2 + n3) * uTurbulence;
    vDisplacement = noise;

    // Radial displacement (makes the tube bulge and contract)
    vec2 radial = normalize(pos.yz);
    float radialNoise = snoise(vec3(pos.x * 3.0 - flowTime * 2.0, pos.y, pos.z)) * uTurbulence;

    pos.y += radial.x * radialNoise * 0.5;
    pos.z += radial.y * radialNoise * 0.5;

    // Thickness variation along stream
    float thicknessVar = 1.0 + sin(pos.x * 5.0 - flowTime * 2.0) * 0.2;
    pos.y *= thicknessVar;
    pos.z *= thicknessVar;

    // Calculate perturbed normal
    float eps = 0.01;
    vec3 tangent = normalize(vec3(1.0, 0.0, 0.0));
    vec3 bitangent = normalize(cross(normal, tangent));
    if (length(bitangent) < 0.1) {
        bitangent = normalize(cross(normal, vec3(0.0, 1.0, 0.0)));
    }
    tangent = normalize(cross(bitangent, normal));

    vec3 p1 = position + tangent * eps;
    vec3 p2 = position + bitangent * eps;

    // Apply same wave deformation to neighbors (ALL wave components!)
    float fw1_wave1 = sin(p1.x * 4.0 - flowTime * 2.0) * uWaveAmount * 0.3;
    float fw1_wave2 = sin(p1.x * 7.0 - flowTime * 3.0) * uWaveAmount * 0.15;
    float fw1_wave3 = cos(p1.x * 3.0 - flowTime * 1.5) * uWaveAmount * 0.2;
    p1.y += fw1_wave1 + fw1_wave2;
    p1.z += fw1_wave3;

    float fw2_wave1 = sin(p2.x * 4.0 - flowTime * 2.0) * uWaveAmount * 0.3;
    float fw2_wave2 = sin(p2.x * 7.0 - flowTime * 3.0) * uWaveAmount * 0.15;
    float fw2_wave3 = cos(p2.x * 3.0 - flowTime * 1.5) * uWaveAmount * 0.2;
    p2.y += fw2_wave1 + fw2_wave2;
    p2.z += fw2_wave3;

    // Radial noise for neighbors - must match pos calculation (line 102)
    float dn1 = snoise(vec3(p1.x * 3.0 - flowTime * 2.0, p1.y, p1.z)) * uTurbulence;
    float dn2 = snoise(vec3(p2.x * 3.0 - flowTime * 2.0, p2.y, p2.z)) * uTurbulence;

    vec2 r1 = normalize(p1.yz);
    vec2 r2 = normalize(p2.yz);
    p1.y += r1.x * dn1 * 0.5;
    p1.z += r1.y * dn1 * 0.5;
    p2.y += r2.x * dn2 * 0.5;
    p2.z += r2.y * dn2 * 0.5;

    // Thickness variation for neighbors - must match pos calculation (line 108)
    float tv1 = 1.0 + sin(p1.x * 5.0 - flowTime * 2.0) * 0.2;
    float tv2 = 1.0 + sin(p2.x * 5.0 - flowTime * 2.0) * 0.2;
    p1.y *= tv1;
    p1.z *= tv1;
    p2.y *= tv2;
    p2.z *= tv2;

    vec3 newNormal = normalize(cross(p1 - pos, p2 - pos));
    if (dot(newNormal, normal) < 0.0) newNormal = -newNormal;

    vNormal = normalize(normalMatrix * newNormal);
    vPosition = pos;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vViewPosition = -mvPosition.xyz;

    gl_Position = projectionMatrix * mvPosition;
}
