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
    // Stronger fresnel for that oil/chrome look
    float F0 = 0.02;
    float fresnel = F0 + (1.0 - F0) * pow(1.0 - NdotV, 4.0);

    // === BASE COLOR ===
    // Very dark, almost black - like dark oil
    vec3 baseColor = vec3(0.005, 0.005, 0.01);

    // === ENVIRONMENT REFLECTION ===
    vec3 envColor = sampleEnvironment(reflectDir);

    // === THIN FILM IRIDESCENCE ===
    // Strong iridescence that varies with view angle and surface
    float filmThickness = 2.0 + vDisplacement * 1.5 + vFlowPosition * 0.3;
    vec3 iridescentColor = thinFilmIridescence(NdotV, filmThickness);

    // Strong iridescent tinting of reflections
    vec3 tintedEnv = envColor * mix(vec3(1.0), iridescentColor, uIridescence * 0.7);

    // === SPECULAR HIGHLIGHTS ===
    vec3 specular = vec3(0.0);

    vec3 lights[3];
    lights[0] = normalize(vec3(2.0, 3.0, 5.0));
    lights[1] = normalize(vec3(-3.0, 2.0, 3.0));
    lights[2] = normalize(vec3(0.0, -1.0, 4.0));

    for (int i = 0; i < 3; i++) {
        vec3 halfDir = normalize(lights[i] + viewDir);
        float NdotH = max(dot(normal, halfDir), 0.0);

        // Sharp specular highlights
        float roughness = 0.03;
        float a = roughness * roughness;
        float a2 = a * a;
        float denom = NdotH * NdotH * (a2 - 1.0) + 1.0;
        float D = a2 / (PI * denom * denom);

        float spec = D * fresnel;
        float intensity = (i == 0) ? 1.0 : 0.4;

        // Tint specular with iridescence too
        specular += spec * intensity * mix(vec3(1.0), iridescentColor, 0.3);
    }

    // === COMPOSE ===
    // Dark base with iridescent reflections on top
    vec3 color = baseColor;

    // Add environment reflections - stronger at edges (fresnel)
    color += tintedEnv * fresnel * 1.2;

    // Add specular highlights
    color += specular;

    // Strong iridescent rim at glancing angles
    float rim = pow(1.0 - NdotV, 3.0);
    vec3 rimIridescent = thinFilmIridescence(rim, filmThickness + 0.5);
    color += envColor * rimIridescent * rim * uIridescence * 0.8;

    // === OUTPUT ===
    color = min(color, vec3(1.0));

    // Gamma correction
    color = pow(max(color, vec3(0.0)), vec3(1.0/2.2));

    gl_FragColor = vec4(color, 1.0);
}
