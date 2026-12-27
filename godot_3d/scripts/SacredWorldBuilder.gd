extends RefCounted

const WATER_LEVEL := 0.0
const SINAI_WADI_CENTER := Vector2(-17.5, 11.0)
const SINAI_SUMMIT_POS := Vector2(-23.0, -18.0)
const EDEN_CENTER := Vector2(24.0, 0.0)


static func get_terrain_height(x: float, z: float) -> float:
	var p := Vector2(x, z)

	# 基底地貌起伏
	var base := 1.05 + 0.28 * sin(x * 0.12) * cos(z * 0.11) + 0.15 * sin((x - z) * 0.25)

	# 1. 西奈半岛南部何烈山（Jabal Musa）：极度干旱陡峭的红褐色花岗岩断崖 + 干涸砾石河谷（Wadi）
	# 严禁出现海湾或泳池绿洲，西侧全程高于水面（y >= 0.85m）
	var d_summit := p.distance_to(SINAI_SUMMIT_POS)
	var sinai_peak := 9.6 * exp(-pow(d_summit / 13.8, 2.0))

	# 外围陡峭花岗岩山脊屏障（北侧与西侧断崖）
	var west_ridge := 5.8 * exp(-pow((x + 36.0) / 7.5, 2.0)) * (1.0 if z < 18.0 else 0.4)
	var north_ridge := 4.6 * exp(-pow((z + 31.0) / 6.8, 2.0)) * (1.0 if x < -4.0 else 0.0)

	# 自然崎岖山脊羊肠牧道：从干涸河谷 (-19.5, 6.0) 经 (-27.0, -6.5) 攀上何烈山腰岩台 (-23, -18)
	var d_ridge1 := _dist_to_segment(p, Vector2(-19.5, 6.0), Vector2(-27.0, -6.5))
	var t_ridge1 := _proj_t(p, Vector2(-19.5, 6.0), Vector2(-27.0, -6.5))
	var ramp1: float = lerpf(1.2, 5.1, t_ridge1) * exp(-pow(d_ridge1 / 4.0, 2.0))

	var d_ridge2 := _dist_to_segment(p, Vector2(-27.0, -6.5), SINAI_SUMMIT_POS)
	var t_ridge2 := _proj_t(p, Vector2(-27.0, -6.5), SINAI_SUMMIT_POS)
	var ramp2: float = lerpf(5.1, 9.4, t_ridge2) * exp(-pow(d_ridge2 / 4.0, 2.0))

	var sinai_h: float = maxf(maxf(sinai_peak, maxf(west_ridge, north_ridge)), maxf(ramp1, ramp2))
	if d_summit < 4.5:
		sinai_h = lerpf(9.25, sinai_h, smoothstep(2.4, 4.5, d_summit))

	# 干涸砾石河谷（Wadi）：浅凹砂砾谷底，但保持干涸（高度 ~0.85m，绝不出水成湖）
	var d_wadi := _dist_to_segment(p, Vector2(-24.0, 15.0), Vector2(-9.0, 8.5))
	var wadi_dip := 0.42 * exp(-pow(d_wadi / 4.6, 2.0))

	# 2. 东侧：创世记第 2 章「有河从伊甸流出来滋润那园子，从那里分为四道」（自然高地水系，仅分布在东侧 x > 6.0）
	var d_eden := p.distance_to(EDEN_CENTER)
	var eden_plateau := 5.35 * (1.0 - smoothstep(9.8, 14.4, d_eden))
	# 自然起伏园地微地形（非人工平整石台）
	if d_eden < 10.5:
		eden_plateau += 0.16 * sin(x * 0.45) * cos(z * 0.45)

	var eden_river_carve := 0.0
	if x > 5.5:
		var ring_factor := exp(-pow((d_eden - 17.0) / 3.2, 2.0))
		var river_n := exp(-pow((x - 24.0) / 2.7, 2.0)) * (1.0 if z < -14.0 else 0.0)
		var river_s := exp(-pow((x - 24.0) / 2.7, 2.0)) * (1.0 if z > 14.0 else 0.0)
		var river_e := exp(-pow((z - 0.0) / 2.7, 2.0)) * (1.0 if x > 38.0 else 0.0)
		eden_river_carve = 2.45 * clampf(ring_factor + river_n * 0.85 + river_s * 0.85 + river_e * 0.85, 0.0, 1.15)

	var h: float = base + sinai_h + eden_plateau - wadi_dip - eden_river_carve
	if x <= 5.5:
		h = maxf(h, 0.82)
	return h


static func get_terrain_color(x: float, z: float, h: float, normal_y: float) -> Color:
	var p := Vector2(x, z)
	# 南西奈前寒武纪红褐色/赭石色花岗岩与干涸砂砾河谷色系
	var wadi_gravel := Color(0.62, 0.45, 0.30)
	var red_granite := Color(0.52, 0.31, 0.20)
	var dark_granite := Color(0.39, 0.25, 0.18)
	var eden_wild_meadow := Color(0.20, 0.54, 0.21)
	var riverbed := Color(0.24, 0.38, 0.36)

	var col := wadi_gravel

	# 西侧何烈山全域：干旱红褐色花岗岩山脊与砾石谷（零草甸绿洲！）
	if x < 6.0:
		var rock_t := clampf((h - 1.1) / 5.5, 0.0, 1.0)
		col = wadi_gravel.lerp(red_granite, rock_t * 0.85)
		if h > 5.0:
			col = col.lerp(dark_granite, clampf((h - 5.0) / 4.5, 0.0, 0.75))
	else:
		# 东侧伊甸水系河床与野生草木园地
		if h < 0.28:
			col = riverbed.lerp(wadi_gravel, clampf((h + 0.8) / 1.08, 0.0, 1.0))
		var d_eden := p.distance_to(EDEN_CENTER)
		if d_eden < 14.5 and h > 1.8:
			col = col.lerp(eden_wild_meadow, 1.0 - smoothstep(10.2, 14.5, d_eden))

	# 陡峭断崖显露红褐花岗岩/石灰岩层理
	if normal_y < 0.80:
		var cliff_t := clampf((0.80 - normal_y) / 0.34, 0.0, 1.0)
		var cliff_col := Color(0.48, 0.41, 0.33) if x > 6.0 else red_granite.darkened(0.14)
		col = col.lerp(cliff_col, cliff_t)

	return col


static func build_terrain_node() -> StaticBody3D:
	var body := StaticBody3D.new()
	body.name = "SacredTerrain"

	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)

	var min_x := -48.0
	var max_x := 54.0
	var min_z := -42.0
	var max_z := 40.0
	var steps_x := 136
	var steps_z := 112
	var dx := (max_x - min_x) / float(steps_x)
	var dz := (max_z - min_z) / float(steps_z)

	var heights := PackedFloat32Array()
	heights.resize((steps_x + 1) * (steps_z + 1))
	for iz in range(steps_z + 1):
		for ix in range(steps_x + 1):
			var wx := min_x + ix * dx
			var wz := min_z + iz * dz
			heights[iz * (steps_x + 1) + ix] = get_terrain_height(wx, wz)

	var normals: Array[Vector3] = []
	normals.resize((steps_x + 1) * (steps_z + 1))
	for iz in range(steps_z + 1):
		for ix in range(steps_x + 1):
			var wx := min_x + ix * dx
			var wz := min_z + iz * dz
			var hl := get_terrain_height(wx - dx, wz)
			var hr := get_terrain_height(wx + dx, wz)
			var hd := get_terrain_height(wx, wz - dz)
			var hu := get_terrain_height(wx, wz + dz)
			normals[iz * (steps_x + 1) + ix] = Vector3(hl - hr, 2.0 * dx, hd - hu).normalized()

	for iz in range(steps_z):
		for ix in range(steps_x):
			var i00 := iz * (steps_x + 1) + ix
			var i10 := i00 + 1
			var i01 := (iz + 1) * (steps_x + 1) + ix
			var i11 := i01 + 1

			_emit_vert(st, min_x + ix * dx, heights[i00], min_z + iz * dz, normals[i00])
			_emit_vert(st, min_x + (ix + 1) * dx, heights[i10], min_z + iz * dz, normals[i10])
			_emit_vert(st, min_x + ix * dx, heights[i01], min_z + (iz + 1) * dz, normals[i01])

			_emit_vert(st, min_x + (ix + 1) * dx, heights[i10], min_z + iz * dz, normals[i10])
			_emit_vert(st, min_x + (ix + 1) * dx, heights[i11], min_z + (iz + 1) * dz, normals[i11])
			_emit_vert(st, min_x + ix * dx, heights[i01], min_z + (iz + 1) * dz, normals[i01])

	var mesh := st.commit()
	var mi := MeshInstance3D.new()
	mi.name = "TerrainMesh"
	mi.mesh = mesh

	var terrain_shader := load("res://shaders/sacred_terrain.gdshader") as Shader
	var mat := ShaderMaterial.new()
	mat.shader = terrain_shader
	mi.material_override = mat
	body.add_child(mi)

	var col_shape := CollisionShape3D.new()
	col_shape.shape = mesh.create_trimesh_shape()
	body.add_child(col_shape)

	return body


static func build_water_and_waterfalls() -> Node3D:
	var root := Node3D.new()
	root.name = "LivingWaters"

	var water_shader := load("res://shaders/sacred_water.gdshader") as Shader
	var water_mat := ShaderMaterial.new()
	water_mat.shader = water_shader

	# 水域严格限制在东侧伊甸四河区域（x = 6..54），何烈山荒漠绝无任何水池海湾！
	var plane := PlaneMesh.new()
	plane.size = Vector2(48.0, 82.0)
	plane.subdivide_width = 64
	plane.subdivide_depth = 80
	var water_mi := MeshInstance3D.new()
	water_mi.mesh = plane
	water_mi.position = Vector3(30.0, WATER_LEVEL, -1.0)
	water_mi.material_override = water_mat
	root.add_child(water_mi)

	# 伊甸园高地中央自然涌泉源头（创 2:10「有河从伊甸流出来滋润那园子，从那里分为四道」）
	var top_pool := MeshInstance3D.new()
	var top_disc := CylinderMesh.new()
	top_disc.top_radius = 3.1
	top_disc.bottom_radius = 3.1
	top_disc.height = 0.08
	top_pool.mesh = top_disc
	top_pool.position = Vector3(EDEN_CENTER.x, 5.42, EDEN_CENTER.y)
	top_pool.material_override = water_mat
	root.add_child(top_pool)

	var wf_shader := load("res://shaders/waterfall_cascade.gdshader") as Shader
	var wf_mat := ShaderMaterial.new()
	wf_mat.shader = wf_shader

	var wf_dirs := [
		{"dir": Vector3(0, 0, -1), "rot_y": 180.0},
		{"dir": Vector3(0, 0, 1),  "rot_y": 0.0},
		{"dir": Vector3(1, 0, 0),  "rot_y": 90.0},
		{"dir": Vector3(-0.72, 0, -0.69), "rot_y": -136.0},
	]

	for info in wf_dirs:
		var d: Vector3 = info["dir"].normalized()
		var stream := MeshInstance3D.new()
		var s_quad := BoxMesh.new()
		s_quad.size = Vector3(1.8, 0.07, 9.6)
		stream.mesh = s_quad
		stream.position = Vector3(EDEN_CENTER.x, 5.40, EDEN_CENTER.y) + d * 6.8
		stream.rotation_degrees.y = info["rot_y"]
		stream.material_override = water_mat
		root.add_child(stream)

		var cascade := MeshInstance3D.new()
		var qm := QuadMesh.new()
		qm.size = Vector2(2.5, 6.0)
		cascade.mesh = qm
		cascade.position = Vector3(EDEN_CENTER.x, 2.60, EDEN_CENTER.y) + d * 12.5
		cascade.rotation_degrees = Vector3(-14.0, info["rot_y"], 0.0)
		cascade.material_override = wf_mat
		root.add_child(cascade)

		var splash := _create_splash_particles()
		splash.position = Vector3(EDEN_CENTER.x, 0.25, EDEN_CENTER.y) + d * 13.6
		root.add_child(splash)

	return root


static func build_burning_bush_node() -> Dictionary:
	var root := Node3D.new()
	root.name = "HorebThornbush"
	var sx := SINAI_SUMMIT_POS.x
	var sz := SINAI_SUMMIT_POS.y
	root.position = Vector3(sx, get_terrain_height(sx, sz), sz)

	# 真实荒漠多刺荆棘丛（希伯来文 seneh）：虬曲褐木枝刺与零星耐旱灰绿细叶，依附在红褐花岗岩乱石旁
	var thornbush := _build_desert_thornbush_mesh()
	root.add_child(thornbush)

	# 火焰严格生在荆棘枝刺之中（y = 0.25~0.95m），表现「荆棘被火烧着，却是没有烧毁」（出 3:2）
	var flames := GPUParticles3D.new()
	flames.amount = 110
	flames.lifetime = 0.78
	flames.emitting = false
	var f_proc := ParticleProcessMaterial.new()
	f_proc.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_SPHERE
	f_proc.emission_sphere_radius = 0.48
	f_proc.direction = Vector3(0.0, 1.0, 0.0)
	f_proc.spread = 28.0
	f_proc.initial_velocity_min = 0.65
	f_proc.initial_velocity_max = 1.45
	f_proc.gravity = Vector3(0.0, 1.35, 0.0)
	f_proc.scale_min = 0.16
	f_proc.scale_max = 0.38
	var s_curve := Curve.new()
	s_curve.add_point(Vector2(0.0, 0.5))
	s_curve.add_point(Vector2(0.35, 1.0))
	s_curve.add_point(Vector2(1.0, 0.08))
	var s_curve_tex := CurveTexture.new()
	s_curve_tex.curve = s_curve
	f_proc.scale_curve = s_curve_tex

	var grad := Gradient.new()
	grad.offsets = PackedFloat32Array([0.0, 0.38, 0.78, 1.0])
	grad.colors = PackedColorArray([
		Color(1.0, 0.90, 0.32, 0.92),
		Color(1.0, 0.44, 0.05, 0.88),
		Color(0.84, 0.15, 0.02, 0.65),
		Color(0.40, 0.04, 0.01, 0.0),
	])
	var grad_tex := GradientTexture1D.new()
	grad_tex.gradient = grad
	f_proc.color_ramp = grad_tex
	flames.process_material = f_proc

	var f_quad := SphereMesh.new()
	f_quad.radius = 0.16
	f_quad.height = 0.40
	var f_mat := StandardMaterial3D.new()
	f_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	f_mat.vertex_color_use_as_albedo = true
	f_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	f_quad.material = f_mat
	flames.draw_pass_1 = f_quad
	flames.position = Vector3(0.0, 0.48, 0.0)
	root.add_child(flames)

	var sparks := GPUParticles3D.new()
	sparks.amount = 32
	sparks.lifetime = 1.4
	sparks.emitting = false
	var s_proc := ParticleProcessMaterial.new()
	s_proc.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_SPHERE
	s_proc.emission_sphere_radius = 0.42
	s_proc.direction = Vector3(0.05, 1.0, 0.0)
	s_proc.spread = 26.0
	s_proc.initial_velocity_min = 1.1
	s_proc.initial_velocity_max = 2.2
	s_proc.gravity = Vector3(0.1, 0.4, 0.0)
	s_proc.scale_min = 0.05
	s_proc.scale_max = 0.10
	sparks.process_material = s_proc
	var s_mesh := SphereMesh.new()
	s_mesh.radius = 0.045
	s_mesh.height = 0.09
	var s_mat := StandardMaterial3D.new()
	s_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	s_mat.albedo_color = Color(1.0, 0.78, 0.25)
	s_mesh.material = s_mat
	sparks.draw_pass_1 = s_mesh
	sparks.position = Vector3(0.0, 0.65, 0.0)
	root.add_child(sparks)

	var light := OmniLight3D.new()
	light.position = Vector3(0.0, 1.05, 0.0)
	light.light_color = Color(1.0, 0.58, 0.16)
	light.light_energy = 0.0
	light.omni_range = 11.0
	light.shadow_enabled = true
	root.add_child(light)

	return {
		"root": root,
		"flames": flames,
		"sparks": sparks,
		"light": light,
	}


static func _build_desert_thornbush_mesh() -> Node3D:
	var bush := Node3D.new()
	var bark_mat := StandardMaterial3D.new()
	bark_mat.albedo_color = Color(0.29, 0.19, 0.12)
	bark_mat.roughness = 0.96

	var dry_scrub_ps := load("res://assets/models/grass_tuft.glb") as PackedScene
	if dry_scrub_ps != null:
		for gi in range(4):
			var gt := dry_scrub_ps.instantiate() as Node3D
			var ga := float(gi) * (TAU / 4.0)
			gt.scale = Vector3(1.25, 0.95, 1.25)
			gt.position = Vector3(cos(ga) * 0.18, 0.0, sin(ga) * 0.18)
			gt.rotation.y = ga
			_tint_node_meshes(gt, Color(0.38, 0.36, 0.21))
			bush.add_child(gt)

	# 36 根向外分叉交错的荒漠荆棘刺枝与尖刺（真实野生刺灌木 seneh 形态）
	for i in range(36):
		var ang := float(i) * (TAU / 36.0) + sin(float(i) * 2.3) * 0.18
		var tilt := 0.22 + fmod(float(i) * 0.23, 0.62)
		var h_len := 0.85 + fmod(float(i) * 0.29, 0.62)

		var branch := MeshInstance3D.new()
		var cyl := CylinderMesh.new()
		cyl.bottom_radius = 0.028
		cyl.top_radius = 0.005
		cyl.height = h_len
		branch.mesh = cyl
		branch.material_override = bark_mat

		var piv := Node3D.new()
		piv.rotation.y = ang
		piv.rotation.z = tilt
		branch.position = Vector3(0.0, h_len * 0.46, 0.0)
		piv.add_child(branch)

		for sub in range(3):
			var twig := MeshInstance3D.new()
			var tc := CylinderMesh.new()
			tc.bottom_radius = 0.011
			tc.top_radius = 0.002
			tc.height = 0.36
			twig.mesh = tc
			twig.material_override = bark_mat
			twig.position = Vector3(0.0, h_len * (0.34 + float(sub) * 0.24), 0.0)
			twig.rotation_degrees = Vector3(34.0 if sub % 2 == 0 else -38.0, 55.0 * float(sub), 42.0)
			piv.add_child(twig)

		bush.add_child(piv)

	var rock_ps := load("res://assets/models/rock_cliff_1.glb") as PackedScene
	if rock_ps != null:
		for r_i in range(3):
			var rk := rock_ps.instantiate() as Node3D
			var ra := float(r_i) * 2.1 + 0.4
			rk.scale = Vector3(0.32, 0.26, 0.32)
			rk.position = Vector3(cos(ra) * 0.68, -0.02, sin(ra) * 0.68)
			rk.rotation.y = ra
			_tint_node_meshes(rk, Color(0.50, 0.30, 0.19))
			bush.add_child(rk)

	return bush


static func populate_scenery_props(parent: Node3D) -> Array[Node3D]:
	var swaying_trees: Array[Node3D] = []
	var red_granite_tint := Color(0.56, 0.33, 0.21)
	var dry_scrub_tint := Color(0.46, 0.42, 0.26)

	# 1. 西奈半岛何烈山（出 3:1-5）：陡峭红褐色花岗岩断崖、乱石山谷 Wadi 与岩缝零星耐旱刺灌木
	# 严禁出现椰枣绿洲、水井绞盘或人工雕凿神庙石坛！
	var peak_backdrop := _spawn_prop(parent, "res://assets/models/mountain_peak.glb", -31.5, -24.5, Vector3(3.6, 4.2, 3.6), 28.0, red_granite_tint)
	peak_backdrop.name = "SinaiGranitePeak"
	_spawn_prop(parent, "res://assets/models/mountain_ridge.glb", -36.0, -4.0, Vector3(3.2, 3.4, 3.2), 78.0, red_granite_tint)

	var rock_spots := [
		Vector2(-24.5, 8.2), Vector2(-12.5, 6.2), Vector2(-29.5, -2.0), Vector2(-16.5, -6.5),
		Vector2(-30.5, -14.5), Vector2(-17.8, -20.5), Vector2(-26.8, -22.5), Vector2(-11.2, 14.8),
		Vector2(-23.8, 15.6),
	]
	for i in range(rock_spots.size()):
		var rp: Vector2 = rock_spots[i]
		var rm := "res://assets/models/rock_cliff_1.glb" if i % 2 == 0 else "res://assets/models/rock_cliff_2.glb"
		_spawn_prop(parent, rm, rp.x, rp.y, Vector3.ONE * (1.7 + fmod(float(i) * 0.37, 1.1)), float(i) * 43.0, red_granite_tint)

	# 岩缝间零星耐旱刺灌木丛（非绿洲阔叶树）
	var scrub_spots := [
		Vector2(-20.8, 14.2), Vector2(-14.6, 12.8), Vector2(-22.2, 7.8),
		Vector2(-15.2, 7.4), Vector2(-25.4, -3.5), Vector2(-20.5, -13.8),
	]
	for i in range(scrub_spots.size()):
		var sp: Vector2 = scrub_spots[i]
		_spawn_prop(parent, "res://assets/models/grass_tuft.glb", sp.x, sp.y, Vector3(1.5, 1.2, 1.5), float(i) * 61.0, dry_scrub_tint)

	# 干涸河谷旁的一块天然粗石岩标（用于触发可选经文问答，无任何人工神庙雕琢）
	_spawn_prop(parent, "res://assets/models/rock_cliff_1.glb", -14.2, 5.2, Vector3(1.25, 1.45, 1.25), -20.0, red_granite_tint)

	# 2. 创世记第 2 章 · 伊甸园自然野生草木、果树与生命树（无方形农田、无道路建筑）
	var tree_of_life := _spawn_prop(parent, "res://assets/models/tree_life.glb", EDEN_CENTER.x, EDEN_CENTER.y - 2.4, Vector3(2.45, 2.65, 2.45), 15.0)
	swaying_trees.append(tree_of_life)
	var canopy_glow := OmniLight3D.new()
	canopy_glow.position = Vector3(EDEN_CENTER.x, get_terrain_height(EDEN_CENTER.x, EDEN_CENTER.y - 2.4) + 4.8, EDEN_CENTER.y - 2.4)
	canopy_glow.light_color = Color(1.0, 0.90, 0.56)
	canopy_glow.light_energy = 1.65
	canopy_glow.omni_range = 13.0
	parent.add_child(canopy_glow)

	var eden_trees := [
		Vector2(18.2, -5.2), Vector2(30.0, -4.8), Vector2(18.5, 5.8), Vector2(29.8, 5.6),
	]
	for i in range(eden_trees.size()):
		var ep: Vector2 = eden_trees[i]
		var et := _spawn_prop(parent, "res://assets/models/tree_common.glb", ep.x, ep.y, Vector3.ONE * (1.18 + float(i % 2) * 0.16), float(i) * 75.0)
		swaying_trees.append(et)

	# 野生花草与野生谷草（创 1:11-12; 2:5 尚无人耕地，自然散生）
	var flower_spots := [
		Vector2(20.6, -0.4), Vector2(27.4, -0.3), Vector2(21.5, 4.2), Vector2(26.6, 4.0),
		Vector2(19.6, 2.2), Vector2(28.2, 2.1),
	]
	for fp in flower_spots:
		_spawn_prop(parent, "res://assets/models/flowers.glb", fp.x, fp.y, Vector3.ONE * 1.28, randf() * 360.0)

	# 比逊河畔哈腓拉地的天然原生金块、香脂树脂（珍珠）与红玛瑙原石（创 2:11-12，严禁现代激光切面宝石）
	_build_havilah_raw_minerals(parent, Vector2(28.2, 19.8))

	return swaying_trees


static func _build_havilah_raw_minerals(parent: Node3D, xz: Vector2) -> void:
	var grp := Node3D.new()
	grp.name = "HavilahNaturalMinerals"
	grp.position = Vector3(xz.x, get_terrain_height(xz.x, xz.y), xz.y)

	# 天然浑圆原生金块（无切面）
	var raw_gold_mat := StandardMaterial3D.new()
	raw_gold_mat.albedo_color = Color(0.86, 0.68, 0.22)
	raw_gold_mat.metallic = 0.72
	raw_gold_mat.roughness = 0.48
	for i in range(3):
		var g := MeshInstance3D.new()
		var sm := SphereMesh.new()
		sm.radial_segments = 8
		sm.rings = 5
		sm.radius = 0.22 - float(i) * 0.04
		sm.height = 0.26 - float(i) * 0.04
		g.mesh = sm
		g.material_override = raw_gold_mat
		g.position = Vector3(float(i) * 0.34 - 0.3, 0.08, float(i % 2) * 0.24)
		grp.add_child(g)

	# 天然香脂树脂（Bdellium / 琥珀乳白原脂）与红玛瑙天然原石（Sardonyx）
	var bdellium_mat := StandardMaterial3D.new()
	bdellium_mat.albedo_color = Color(0.88, 0.74, 0.46)
	bdellium_mat.roughness = 0.52
	var bd := MeshInstance3D.new()
	var bds := SphereMesh.new()
	bds.radial_segments = 9
	bds.rings = 5
	bds.radius = 0.16
	bds.height = 0.20
	bd.mesh = bds
	bd.material_override = bdellium_mat
	bd.position = Vector3(-0.22, 0.07, 0.36)
	grp.add_child(bd)

	var onyx_mat := StandardMaterial3D.new()
	onyx_mat.albedo_color = Color(0.58, 0.20, 0.14)
	onyx_mat.roughness = 0.58
	var ox := MeshInstance3D.new()
	var oxs := SphereMesh.new()
	oxs.radial_segments = 7
	oxs.rings = 4
	oxs.radius = 0.24
	oxs.height = 0.28
	ox.mesh = oxs
	ox.material_override = onyx_mat
	ox.position = Vector3(0.42, 0.09, -0.25)
	grp.add_child(ox)

	parent.add_child(grp)


static func _spawn_prop(parent: Node3D, res_path: String, x: float, z: float, sc: Vector3, rot_y_deg: float, tint: Color = Color(1, 1, 1, 1)) -> Node3D:
	var ps := load(res_path) as PackedScene
	var n := ps.instantiate() as Node3D
	n.position = Vector3(x, get_terrain_height(x, z) - 0.05, z)
	n.scale = sc
	n.rotation_degrees.y = rot_y_deg
	if tint != Color(1, 1, 1, 1):
		_tint_node_meshes(n, tint)
	parent.add_child(n)
	return n


static func _tint_node_meshes(n: Node, tint: Color) -> void:
	if n is MeshInstance3D:
		var mi := n as MeshInstance3D
		if mi.mesh != null:
			for s in range(mi.mesh.get_surface_count()):
				var orig := mi.get_active_material(s)
				if orig is StandardMaterial3D:
					var dup := (orig as StandardMaterial3D).duplicate() as StandardMaterial3D
					dup.albedo_color = dup.albedo_color.lerp(tint, 0.78)
					dup.roughness = 0.92
					dup.metallic = 0.0
					mi.set_surface_override_material(s, dup)
	for c in n.get_children():
		_tint_node_meshes(c, tint)


static func _create_splash_particles() -> GPUParticles3D:
	var p := GPUParticles3D.new()
	p.amount = 40
	p.lifetime = 1.05
	p.emitting = true
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(1.2, 0.15, 0.5)
	pm.direction = Vector3(0.0, 1.0, 0.2)
	pm.spread = 40.0
	pm.initial_velocity_min = 1.1
	pm.initial_velocity_max = 2.4
	pm.gravity = Vector3(0.0, -3.2, 0.0)
	pm.scale_min = 0.20
	pm.scale_max = 0.50
	var g := Gradient.new()
	g.colors = PackedColorArray([Color(0.92, 0.98, 1.0, 0.68), Color(0.85, 0.96, 1.0, 0.0)])
	var gt := GradientTexture1D.new()
	gt.gradient = g
	pm.color_ramp = gt
	p.process_material = pm

	var sm := SphereMesh.new()
	sm.radius = 0.22
	sm.height = 0.44
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.vertex_color_use_as_albedo = true
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	sm.material = mat
	p.draw_pass_1 = sm
	return p


static func _emit_vert(st: SurfaceTool, x: float, y: float, z: float, n: Vector3) -> void:
	st.set_color(get_terrain_color(x, z, y, n.y))
	st.set_normal(n)
	st.set_uv(Vector2(x * 0.12, z * 0.12))
	st.add_vertex(Vector3(x, y, z))


static func _dist_to_segment(p: Vector2, a: Vector2, b: Vector2) -> float:
	var ab := b - a
	var t := clampf((p - a).dot(ab) / maxf(ab.length_squared(), 0.0001), 0.0, 1.0)
	return p.distance_to(a + ab * t)


static func _proj_t(p: Vector2, a: Vector2, b: Vector2) -> float:
	var ab := b - a
	return clampf((p - a).dot(ab) / maxf(ab.length_squared(), 0.0001), 0.0, 1.0)
