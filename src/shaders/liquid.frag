uniform float uTime;
uniform float uFlowSpeed;
uniform float uIridescence;

varying vec3 vNormal;
varying vec3 vPosition;
varying vec3 vViewPosition;
varying float vFlowPosition;
varying float vDisplacement;

#define PI 3.14159265359

// Attempt to match reference images:
// - Smooth chrome/glass look with environment reflections
// - Subtle iridescence across entire surface (not just edges)
// - Colors: teal, green, purple, pink gradients
// - Very smooth transitions, no banding

// Attempt smooth multi-color gradient without branches
vec3 sampleEnvironment(vec3 reflectDir) {
    float y = reflectDir.y * 0.5 + 0.5; // 0 to 1

    // Color palette matching references
    vec3 c0 = vec3(0.8, 0.95, 0.85);   // Bright seafoam (bottom)
    vec3 c1 = vec3(0.4, 0.9, 0.7);     // Teal
    vec3 c2 = vec3(0.6, 0.85, 0.75);   // Pale green
    vec3 c3 = vec3(0.1, 0.15, 0.2);    // Dark blue-grey (top)

    // Attempt smooth gradient using smoothstep blends
    float t = y;
    vec3 envColor = c0;
    envColor = mix(envColor, c1, smoothstep(0.0, 0.35, t));
    envColor = mix(envColor, c2, smoothstep(0.3, 0.65, t));
    envColor = mix(envColor, c3, smoothstep(0.6, 1.0, t));

    // Side color variation (purple/pink)
    float sideBlend = abs(reflectDir.x);
    vec3 sideColor = mix(
        vec3(0.3, 0.2, 0.4),  // Purple
        vec3(0.7, 0.4, 0.6),  // Pink
        smoothstep(0.0, 1.0, y)
    );
    envColor = mix(envColor, sideColor, smoothstep(0.0, 1.0, sideBlend) * 0.5);

    return envColor;
}

// Thin-film interference for subtle iridescence
vec3 thinFilmIridescence(float cosTheta, float thickness) {
    // Attempt a more physical thin-film effect
    float delta = thickness * cosTheta;

    // Different wavelengths interfere differently
    vec3 color;
    color.r = 0.5 + 0.5 * cos(2.0 * PI * (delta * 1.0));
    color.g = 0.5 + 0.5 * cos(2.0 * PI * (delta * 1.15));
    color.b = 0.5 + 0.5 * cos(2.0 * PI * (delta * 1.3));

    return color;
}

void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPosition);

    // Core angles
    float NdotV = max(dot(normal, viewDir), 0.0);
    vec3 reflectDir = reflect(-viewDir, normal);

    // === FRESNEL ===
    // Schlick approximation with F0 for glass/chrome
    float F0 = 0.04; // Dielectric base
    float fresnel = F0 + (1.0 - F0) * pow(1.0 - NdotV, 5.0);

    // === ENVIRONMENT REFLECTION ===
    vec3 envColor = sampleEnvironment(reflectDir);

    // === BASE COLOR ===
    // Dark but with subtle color, not pure black
    vec3 baseColor = vec3(0.02, 0.03, 0.04);

    // Add subtle view-dependent color to base (like the references)
    vec3 viewTint = sampleEnvironment(normal) * 0.15;
    baseColor += viewTint;

    // === THIN FILM IRIDESCENCE ===
    // Subtle color variation based on view angle and position
    float filmThickness = 1.5 + vDisplacement * 0.5 + vFlowPosition * 0.1;
    vec3 iridescentColor = thinFilmIridescence(NdotV, filmThickness);

    // Blend iridescence subtly into the reflection
    vec3 tintedEnv = mix(envColor, envColor * iridescentColor, uIridescence * 0.4);

    // === SPECULAR HIGHLIGHTS ===
    vec3 specular = vec3(0.0);

    // Multiple lights for chrome look
    vec3 lights[3];
    lights[0] = normalize(vec3(2.0, 3.0, 5.0));
    lights[1] = normalize(vec3(-3.0, 2.0, 3.0));
    lights[2] = normalize(vec3(0.0, -1.0, 4.0));

    for (int i = 0; i < 3; i++) {
        vec3 halfDir = normalize(lights[i] + viewDir);
        float NdotH = max(dot(normal, halfDir), 0.0);

        // GGX-like specular for sharp but smooth highlights
        float roughness = 0.05;
        float a = roughness * roughness;
        float a2 = a * a;
        float denom = NdotH * NdotH * (a2 - 1.0) + 1.0;
        float D = a2 / (PI * denom * denom);

        float spec = D * fresnel;
        float intensity = (i == 0) ? 0.8 : 0.3;

        specular += spec * intensity * vec3(1.0);
    }

    // === COMPOSE ===
    // Blend between base and environment based on fresnel
    vec3 color = mix(baseColor, tintedEnv, fresnel);

    // Add specular on top
    color += specular;

    // Edge enhancement - subtle bright rim
    float rim = pow(1.0 - NdotV, 4.0);
    vec3 rimColor = tintedEnv * 1.5;
    color += rimColor * rim * 0.3;

    // === OUTPUT ===
    // Clamp to prevent overflow
    color = min(color, vec3(1.0));

    // Subtle tone mapping for smoother gradients
    color = color / (color + vec3(0.5)) * 1.5;

    // Gamma correction
    color = pow(max(color, vec3(0.0)), vec3(1.0/2.2));

    gl_FragColor = vec4(color, 1.0);
}
