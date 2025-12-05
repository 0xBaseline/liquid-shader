uniform float uTime;
uniform float uDistortion;
uniform float uSpeed;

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

// Swirl function - creates rotating bands around the sphere
vec3 swirl(vec3 pos, float time) {
    // Convert to spherical-ish coordinates for swirl
    float r = length(pos);
    float theta = atan(pos.z, pos.x);
    float phi = acos(pos.y / r);

    // Create swirling bands that wrap around the sphere
    // Multiple frequencies for complexity like in the reference
    float swirl1 = sin(phi * 3.0 + theta * 2.0 + time * 0.5) * 0.15;
    float swirl2 = sin(phi * 5.0 - theta * 3.0 + time * 0.3) * 0.08;
    float swirl3 = cos(phi * 2.0 + theta * 4.0 - time * 0.4) * 0.1;

    // Combine swirls
    float swirlAmount = swirl1 + swirl2 + swirl3;

    return pos * (1.0 + swirlAmount * 0.3);
}

void main() {
    vec3 pos = position;
    float time = uTime * uSpeed;

    // Store original normal direction
    vec3 dir = normalize(pos);

    // === SWIRLING BAND DISTORTIONS ===
    // These create the flowing wave patterns seen in the reference

    // Primary swirl - large bands wrapping around
    float angle1 = atan(pos.z, pos.x);
    float elevation = asin(clamp(pos.y / length(pos), -1.0, 1.0));

    // Create flowing bands at different angles
    float band1 = sin(elevation * 4.0 + angle1 * 2.0 + time * 0.6);
    float band2 = sin(elevation * 3.0 - angle1 * 3.0 - time * 0.4);
    float band3 = cos(elevation * 5.0 + angle1 * 1.5 + time * 0.5);

    // Combine bands with different weights
    float bandDistortion = band1 * 0.12 + band2 * 0.08 + band3 * 0.06;

    // === TURBULENT NOISE ===
    // Add organic variation
    vec3 noisePos = pos * 2.0 + vec3(time * 0.2, time * 0.15, time * 0.1);
    float n1 = snoise(noisePos);
    float n2 = snoise(noisePos * 2.0 + 50.0) * 0.5;
    float n3 = snoise(noisePos * 4.0 + 100.0) * 0.25;
    float noise = (n1 + n2 + n3) * 0.15;

    // === APPLY DISTORTIONS ===
    float totalDistortion = (bandDistortion + noise * 0.5) * uDistortion;
    vDisplacement = totalDistortion;

    // Displace along normal direction
    pos = pos + dir * totalDistortion;

    // === CALCULATE PERTURBED NORMAL ===
    float eps = 0.01;

    // Get tangent vectors on the sphere
    vec3 tangent = normalize(cross(dir, vec3(0.0, 1.0, 0.0)));
    if (length(tangent) < 0.1) {
        tangent = normalize(cross(dir, vec3(1.0, 0.0, 0.0)));
    }
    vec3 bitangent = normalize(cross(dir, tangent));

    // Sample neighboring points
    vec3 p1 = position + tangent * eps;
    vec3 p2 = position + bitangent * eps;

    // Apply same distortion to neighbors
    vec3 dir1 = normalize(p1);
    vec3 dir2 = normalize(p2);

    float angle1_p1 = atan(p1.z, p1.x);
    float elev1 = asin(clamp(p1.y / length(p1), -1.0, 1.0));
    float band1_p1 = sin(elev1 * 4.0 + angle1_p1 * 2.0 + time * 0.6);
    float band2_p1 = sin(elev1 * 3.0 - angle1_p1 * 3.0 - time * 0.4);
    float band3_p1 = cos(elev1 * 5.0 + angle1_p1 * 1.5 + time * 0.5);
    float bd1 = band1_p1 * 0.12 + band2_p1 * 0.08 + band3_p1 * 0.06;
    vec3 np1 = p1 * 2.0 + vec3(time * 0.2, time * 0.15, time * 0.1);
    float noise1 = (snoise(np1) + snoise(np1 * 2.0 + 50.0) * 0.5 + snoise(np1 * 4.0 + 100.0) * 0.25) * 0.15;
    float dist1 = (bd1 + noise1 * 0.5) * uDistortion;
    p1 = p1 + dir1 * dist1;

    float angle1_p2 = atan(p2.z, p2.x);
    float elev2 = asin(clamp(p2.y / length(p2), -1.0, 1.0));
    float band1_p2 = sin(elev2 * 4.0 + angle1_p2 * 2.0 + time * 0.6);
    float band2_p2 = sin(elev2 * 3.0 - angle1_p2 * 3.0 - time * 0.4);
    float band3_p2 = cos(elev2 * 5.0 + angle1_p2 * 1.5 + time * 0.5);
    float bd2 = band1_p2 * 0.12 + band2_p2 * 0.08 + band3_p2 * 0.06;
    vec3 np2 = p2 * 2.0 + vec3(time * 0.2, time * 0.15, time * 0.1);
    float noise2 = (snoise(np2) + snoise(np2 * 2.0 + 50.0) * 0.5 + snoise(np2 * 4.0 + 100.0) * 0.25) * 0.15;
    float dist2 = (bd2 + noise2 * 0.5) * uDistortion;
    p2 = p2 + dir2 * dist2;

    // Compute perturbed normal
    vec3 newNormal = normalize(cross(p1 - pos, p2 - pos));
    if (dot(newNormal, dir) < 0.0) newNormal = -newNormal;

    vNormal = normalize(normalMatrix * newNormal);
    vPosition = pos;
    vFlowPosition = elevation + time * 0.1;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vViewPosition = -mvPosition.xyz;

    gl_Position = projectionMatrix * mvPosition;
}
