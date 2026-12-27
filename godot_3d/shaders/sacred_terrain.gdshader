shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_back, diffuse_burley, specular_schlick_ggx;

varying vec3 v_world_pos;
varying vec3 v_world_nrm;
varying vec4 v_vert_col;

float hash21(vec2 p) {
	p = fract(p * vec2(127.1, 311.7));
	p += dot(p, p + 34.23);
	return fract(p.x * p.y);
}

float value_noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(
		mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
		mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
		u.y
	);
}

float fbm(vec2 p) {
	float v = 0.0;
	float a = 0.5;
	mat2 rot = mat2(vec2(0.8, -0.6), vec2(0.6, 0.8));
	for (int i = 0; i < 4; i++) {
		v += a * value_noise(p);
		p = rot * p * 2.05;
		a *= 0.5;
	}
	return v;
}

void vertex() {
	v_world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	v_world_nrm = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
	v_vert_col = COLOR;
}

void fragment() {
	vec2 xz = v_world_pos.xz;
	float n_macro = fbm(xz * 0.22);
	float n_mid = fbm(xz * 0.95);
	float n_fine = fbm(xz * 3.8);

	// 识别草地权重（绿色通道高于红蓝均值）与陡坡岩石权重
	float grass_mask = clamp((v_vert_col.g - max(v_vert_col.r, v_vert_col.b)) * 4.2, 0.0, 1.0);
	float cliff_mask = clamp((0.82 - v_world_nrm.y) * 3.2, 0.0, 1.0);

	// 西奈风蚀沙纹 + 岩层水平沉积纹理 + 伊甸繁茂草甸微斑驳
	float sand_ripple = sin(xz.x * 2.6 + xz.y * 1.4 + n_mid * 4.5) * 0.5 + 0.5;
	float strata = sin(v_world_pos.y * 4.6 + n_macro * 5.0) * 0.5 + 0.5;

	vec3 base_col = v_vert_col.rgb;
	// 沙漠与岩石色温沉稳饱满，防止高光过曝发白
	vec3 desert_detail = base_col * mix(0.82, 1.08, sand_ripple * 0.55 + n_fine * 0.45);
	vec3 grass_detail = mix(vec3(0.14, 0.39, 0.16), vec3(0.28, 0.56, 0.22), n_mid * 0.65 + n_fine * 0.35);
	vec3 cliff_detail = mix(vec3(0.36, 0.26, 0.19), vec3(0.54, 0.42, 0.31), strata * 0.65 + n_fine * 0.35);

	vec3 col = mix(desert_detail, grass_detail, grass_mask);
	col = mix(col, cliff_detail, cliff_mask * 0.85);

	// 水岸湿润暗边（高度接近水面 0.0m 时呈现湿润深沙石质感）
	float wet = 1.0 - smoothstep(-0.15, 0.42, v_world_pos.y);
	col = mix(col, col * vec3(0.58, 0.62, 0.65), wet * 0.75);

	// 真实微表面凹凸法线扰动
	float eps = 0.08;
	float h0 = fbm(xz * 2.2) + sand_ripple * 0.18 * (1.0 - grass_mask);
	float hx = fbm((xz + vec2(eps, 0.0)) * 2.2) + (sin((xz.x + eps) * 2.6 + xz.y * 1.4 + n_mid * 4.5) * 0.5 + 0.5) * 0.18 * (1.0 - grass_mask);
	float hz = fbm((xz + vec2(0.0, eps)) * 2.2) + (sin(xz.x * 2.6 + (xz.y + eps) * 1.4 + n_mid * 4.5) * 0.5 + 0.5) * 0.18 * (1.0 - grass_mask);
	vec3 world_bump = normalize(v_world_nrm + vec3(h0 - hx, 0.0, h0 - hz) * 1.35);
	NORMAL = normalize((VIEW_MATRIX * vec4(world_bump, 0.0)).xyz);

	ALBEDO = col;
	ROUGHNESS = mix(0.90, 0.32, wet * 0.8);
	METALLIC = 0.02;
}
