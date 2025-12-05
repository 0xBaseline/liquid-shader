uniform float uTime;
uniform float uFlowSpeed;
uniform float uIridescence;

varying vec3 vNormal;
varying vec3 vPosition;
varying vec3 vViewPosition;
varying float vFlowPosition;
varying float vDisplacement;

#define PI 3.14159265359

vec3 hsv2rgb(vec3 c) {
    vec4 K = vec4(1.0, 2.0/3.0, 1.0/3.0, 3.0);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

vec3 thinFilm(float cosTheta, float thickness) {
    float delta = thickness * 2.0 / max(cosTheta, 0.05);

    vec3 color;
    color.r = sin(delta * 9.0) * 0.5 + 0.5;
    color.g = sin(delta * 11.0) * 0.5 + 0.5;
    color.b = sin(delta * 13.0) * 0.5 + 0.5;

    return color * color;
}

void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPosition);

    float NdotV = max(dot(normal, viewDir), 0.0);
    float fresnel = pow(1.0 - NdotV, 3.0);

    // Film thickness varies with flow position and displacement
    float thickness = 0.3 + vDisplacement * 1.0 + sin(vFlowPosition * 2.0) * 0.15;

    // Thin film interference - flows with the stream
    vec3 filmColor = thinFilm(NdotV, thickness);

    // Spectral colors that flow along the stream
    float hue = fract(vFlowPosition * 0.2 + vDisplacement * 0.3);
    vec3 spectral = hsv2rgb(vec3(hue, 0.75, 0.95));

    // Combine iridescent colors
    vec3 iridescent = mix(filmColor, spectral, 0.45) * uIridescence;

    // Chromatic refraction
    vec3 refractColor;
    refractColor.r = dot(refract(-viewDir, normal, 1.0/1.45), normal) * 0.5 + 0.5;
    refractColor.g = dot(refract(-viewDir, normal, 1.0/1.50), normal) * 0.5 + 0.5;
    refractColor.b = dot(refract(-viewDir, normal, 1.0/1.55), normal) * 0.5 + 0.5;

    // Dark base
    vec3 baseColor = vec3(0.02, 0.03, 0.06);

    // Specular highlights
    vec3 specular = vec3(0.0);
    vec3 lights[4];
    lights[0] = normalize(vec3(2.0, 4.0, 5.0));
    lights[1] = normalize(vec3(-3.0, 2.0, 3.0));
    lights[2] = normalize(vec3(0.0, -2.0, 4.0));
    lights[3] = normalize(vec3(3.0, 0.0, -2.0));

    for (int i = 0; i < 4; i++) {
        vec3 halfDir = normalize(lights[i] + viewDir);
        float spec = pow(max(dot(normal, halfDir), 0.0), 100.0);
        vec3 specTint = mix(vec3(1.0), iridescent, 0.3);
        specular += spec * specTint * (i == 0 ? 1.0 : 0.4);
    }

    // Compose final color
    vec3 color = baseColor;

    // Iridescence at edges
    color = mix(color, iridescent, fresnel * 0.95);

    // Chromatic tint
    color = mix(color, refractColor, fresnel * 0.35);

    // Specular
    color += specular * 0.85;

    // Rim glow
    vec3 rimColor = mix(vec3(0.4, 0.7, 0.9), iridescent, 0.6);
    color += rimColor * pow(fresnel, 4.0) * 0.45;

    // Inner color variation
    float innerVar = smoothstep(0.2, 0.5, NdotV) * (1.0 - smoothstep(0.5, 0.9, NdotV));
    color += filmColor * innerVar * 0.12;

    // Gamma
    color = pow(color, vec3(1.0/2.2));

    gl_FragColor = vec4(color, 1.0);
}
