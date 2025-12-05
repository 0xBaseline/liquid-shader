precision highp float;

uniform float uTime;
uniform float uFlowSpeed;
uniform float uIridescence;

varying vec3 vNormal;
varying vec3 vPosition;
varying vec3 vViewPosition;
varying float vFlowPosition;
varying float vDisplacement;

const float PI = 3.14159265359;

// =============================================
// IRIDESCENCE COLOR PALETTE
// Fresnel ramp: Black -> Deep Purple -> Violet -> Teal -> Cyan -> White
// Edit these colors to change the iridescence appearance
// =============================================
const vec3 COLOR_BLACK = vec3(0.0, 0.0, 0.0);            // Center of object (looking straight at it)
const vec3 COLOR_DEEP_PURPLE = vec3(0.3, 0.0, 0.5);      // First color at slight angles
const vec3 COLOR_VIOLET = vec3(0.498, 0.0, 1.0);         // #7F00FF - Electric Indigo
const vec3 COLOR_TEAL = vec3(0.0, 0.98, 0.604);          // #00FA9A - Medium Spring Green
const vec3 COLOR_CYAN = vec3(0.0, 1.0, 1.0);             // #00FFFF - Electric Cyan (edges)
const vec3 COLOR_WHITE = vec3(1.0, 1.0, 1.0);            // Brightest specular highlights

// Smooth step with adjustable sharpness
float smootherstep(float edge0, float edge1, float x) {
    x = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
    return x * x * x * (x * (x * 6.0 - 15.0) + 10.0);
}

// =============================================
// FRESNEL COLOR RAMP
// Maps viewing angle to colors from the palette above
// fresnel = 0.0 at center, 1.0 at edges
// Adjust the threshold values (0.15, 0.35, etc.) to control color distribution
// =============================================
vec3 fresnelColorRamp(float fresnel) {
    vec3 color;

    // Remap fresnel for more color in the mid-range (adjust exponent to shift distribution)
    float f = pow(fresnel, 0.7);

    if (f < 0.15) {
        // 0% - 15%: Black to Deep Purple (center area)
        color = mix(COLOR_BLACK, COLOR_DEEP_PURPLE, smootherstep(0.0, 0.15, f));
    } else if (f < 0.35) {
        // 15% - 35%: Deep Purple to Violet
        color = mix(COLOR_DEEP_PURPLE, COLOR_VIOLET, smootherstep(0.15, 0.35, f));
    } else if (f < 0.6) {
        // 35% - 60%: Violet to Teal
        color = mix(COLOR_VIOLET, COLOR_TEAL, smootherstep(0.35, 0.6, f));
    } else if (f < 0.97) {
        // 60% - 97%: Teal to Cyan (most of the edge is cyan)
        color = mix(COLOR_TEAL, COLOR_CYAN, smootherstep(0.6, 0.97, f));
    } else {
        // 97% - 100%: Very thin white edge (only at absolute extremes)
        color = mix(COLOR_CYAN, COLOR_WHITE, smootherstep(0.97, 1.0, f));
    }

    return color;
}

// Add variation to fresnel based on surface properties
float modulatedFresnel(float baseFresnel, vec3 pos, float displacement) {
    // Add subtle variation based on position and displacement
    float variation = sin(pos.x * 8.0 + uTime * uFlowSpeed * 0.5) * 0.05
                    + sin(pos.y * 12.0 + displacement * 5.0) * 0.03
                    + sin(vFlowPosition * 4.0) * 0.04;

    return clamp(baseFresnel + variation, 0.0, 1.0);
}

// Procedural environment with cool tones
vec3 proceduralEnvMap(vec3 reflectDir) {
    float y = reflectDir.y * 0.5 + 0.5;
    float x = atan(reflectDir.z, reflectDir.x) / (2.0 * PI) + 0.5;

    // Cool-toned dark environment
    vec3 darkColor = vec3(0.01, 0.01, 0.02);
    vec3 lightColor = vec3(0.05, 0.08, 0.12);

    vec3 envColor = mix(darkColor, lightColor, pow(y, 0.6));

    // Subtle cool variation
    float wave = sin(x * 15.0 + y * 10.0 + uTime * 0.05) * 0.02;
    envColor += vec3(wave * 0.5, wave * 0.8, wave);

    return envColor;
}

// GGX/Trowbridge-Reitz normal distribution
float distributionGGX(vec3 N, vec3 H, float roughness) {
    float a = roughness * roughness;
    float a2 = a * a;
    float NdotH = max(dot(N, H), 0.0);
    float NdotH2 = NdotH * NdotH;

    float num = a2;
    float denom = (NdotH2 * (a2 - 1.0) + 1.0);
    denom = PI * denom * denom;

    return num / denom;
}

// Geometry function for microfacet model
float geometrySmith(float NdotV, float NdotL, float roughness) {
    float r = roughness + 1.0;
    float k = (r * r) / 8.0;

    float ggx1 = NdotV / (NdotV * (1.0 - k) + k);
    float ggx2 = NdotL / (NdotL * (1.0 - k) + k);

    return ggx1 * ggx2;
}

// Compute specular highlight from a light source
vec3 computeSpecular(vec3 N, vec3 V, vec3 L, vec3 lightColor, float roughness, vec3 F0) {
    vec3 H = normalize(V + L);

    float NdotV = max(dot(N, V), 0.001);
    float NdotL = max(dot(N, L), 0.0);
    float NdotH = max(dot(N, H), 0.0);
    float VdotH = max(dot(V, H), 0.0);

    // Fresnel
    vec3 F = F0 + (1.0 - F0) * pow(1.0 - VdotH, 5.0);

    // Distribution
    float D = distributionGGX(N, H, roughness);

    // Geometry
    float G = geometrySmith(NdotV, NdotL, roughness);

    // Cook-Torrance BRDF
    vec3 specular = (D * G * F) / (4.0 * NdotV * NdotL + 0.001);

    return specular * lightColor * NdotL;
}

void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPosition);

    // Flip normal for backfaces
    if (!gl_FrontFacing) {
        normal = -normal;
    }

    // ============================================
    // FRESNEL CALCULATION
    // ============================================

    float NdotV = max(dot(normal, viewDir), 0.0);

    // Raw fresnel - 1.0 at edges, 0.0 at center
    float rawFresnel = pow(1.0 - NdotV, 4.0);

    // Modulate fresnel with surface variation for organic feel
    float fresnel = modulatedFresnel(rawFresnel, vPosition, vDisplacement);

    // ============================================
    // FRESNEL COLOR RAMP (Bioluminescent Cool Tones)
    // Black -> Deep Purple -> Violet -> Teal -> Cyan -> White
    // ============================================

    vec3 iridColor = fresnelColorRamp(fresnel);

    // Apply iridescence intensity control
    iridColor *= uIridescence;

    // ============================================
    // ENVIRONMENT REFLECTION
    // ============================================

    vec3 reflectDir = reflect(-viewDir, normal);
    vec3 envColor = proceduralEnvMap(reflectDir);

    // ============================================
    // SPECULAR HIGHLIGHTS (with cool-tinted colors)
    // ============================================

    float roughness = 0.06; // Very glossy for sharp highlights
    vec3 F0 = vec3(0.04);

    vec3 specular = vec3(0.0);

    // Main light - slight cyan tint
    vec3 light1Dir = normalize(vec3(1.0, 1.0, 0.8));
    vec3 light1Color = vec3(0.9, 1.0, 1.0) * 2.5;
    specular += computeSpecular(normal, viewDir, light1Dir, light1Color, roughness, F0);

    // Fill light - violet tint
    vec3 light2Dir = normalize(vec3(-0.8, 0.5, 0.6));
    vec3 light2Color = vec3(0.8, 0.7, 1.0) * 1.5;
    specular += computeSpecular(normal, viewDir, light2Dir, light2Color, roughness, F0);

    // Rim light - teal tint
    vec3 light3Dir = normalize(vec3(0.0, 0.3, -1.0));
    vec3 light3Color = vec3(0.5, 1.0, 0.9) * 1.2;
    specular += computeSpecular(normal, viewDir, light3Dir, light3Color, roughness, F0);

    // Additional accent light for more highlights
    vec3 light4Dir = normalize(vec3(-0.5, -0.3, 0.8));
    vec3 light4Color = vec3(0.7, 0.5, 1.0) * 0.8;
    specular += computeSpecular(normal, viewDir, light4Dir, light4Color, roughness, F0);

    // ============================================
    // FINAL COMPOSITION
    // ============================================

    // Pitch black base - center of object stays dark
    vec3 baseColor = vec3(0.002, 0.002, 0.005);

    // Iridescent rim color (only at edges via fresnel)
    vec3 rimColor = iridColor * (0.8 + envColor * 0.2);

    // Blend: base in center, iridescent colors at edges
    // The fresnel directly controls this - low fresnel = black center
    vec3 finalColor = mix(baseColor, rimColor, fresnel * uIridescence);

    // Add specular highlights - tinted with iridescent colors (minimal white)
    // Specular stays colored, not white
    vec3 tintedSpecular = specular * mix(COLOR_CYAN, iridColor + vec3(0.2), 0.5);
    finalColor += tintedSpecular * 0.7;

    // Extra rim glow for that bioluminescent edge effect
    float rimGlow = pow(fresnel, 2.0);
    finalColor += iridColor * rimGlow * 0.4 * uIridescence;

    // Tone mapping - keeps colors saturated, prevents blowing out to white
    finalColor = finalColor / (finalColor + vec3(0.8));
    finalColor = pow(finalColor, vec3(0.95));

    // Boost saturation slightly
    float luma = dot(finalColor, vec3(0.299, 0.587, 0.114));
    finalColor = mix(vec3(luma), finalColor, 1.15);

    gl_FragColor = vec4(finalColor, 1.0);
}
