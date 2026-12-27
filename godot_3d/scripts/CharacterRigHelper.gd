extends RefCounted

static func get_humanoid_library(target_skel: Skeleton3D) -> AnimationLibrary:
	var src_scene := load("res://assets/models/humanoid_anims.glb") as PackedScene
	if src_scene == null:
		return AnimationLibrary.new()
	var src_inst := src_scene.instantiate()
	var src_ap := _find_anim_player(src_inst)
	var lib := AnimationLibrary.new()
	if src_ap == null:
		src_inst.free()
		return lib

	var skel_rel_path := "RootNode/CharacterArmature/Skeleton3D"
	var valid_bones := {}
	for b in range(target_skel.get_bone_count()):
		valid_bones[target_skel.get_bone_name(b)] = true

	var loop_names := {
		"Idle_Neutral": true,
		"Idle_Sword": true,
		"Walk": true,
		"Run": true,
	}

	for full_name in src_ap.get_animation_list():
		var src_anim := src_ap.get_animation(full_name)
		if src_anim == null:
			continue
		var short_name := full_name
		if "|" in full_name:
			short_name = full_name.split("|")[1]

		var dst := Animation.new()
		dst.length = src_anim.length
		dst.loop_mode = Animation.LOOP_LINEAR if loop_names.has(short_name) else Animation.LOOP_NONE

		for t in range(src_anim.get_track_count()):
			if src_anim.track_get_type(t) != Animation.TYPE_ROTATION_3D:
				continue
			var orig_path := String(src_anim.track_get_path(t))
			var colon_idx := orig_path.find(":")
			if colon_idx == -1:
				continue
			var bone_name := orig_path.substr(colon_idx + 1)
			if bone_name == "Body":
				bone_name = "Hips"
			if not valid_bones.has(bone_name):
				continue

			var dst_track := dst.add_track(Animation.TYPE_ROTATION_3D)
			dst.track_set_path(dst_track, NodePath(skel_rel_path + ":" + bone_name))
			dst.track_set_interpolation_type(dst_track, Animation.INTERPOLATION_CUBIC)
			var key_count := src_anim.track_get_key_count(t)
			for k in range(key_count):
				var kt := src_anim.track_get_key_time(t, k)
				var kv: Quaternion = src_anim.track_get_key_value(t, k)
				dst.rotation_track_insert_key(dst_track, kt, kv)

		lib.add_animation(short_name, dst)

	src_inst.free()
	return lib


static func setup_humanoid(model_path: String, role_style: String, with_wooden_staff: bool = false) -> Dictionary:
	var wrapper := Node3D.new()
	var actual_path := model_path
	if role_style in ["moses", "adam"]:
		actual_path = "res://assets/models/moses_king.glb"
	elif role_style == "eve":
		actual_path = "res://assets/models/eve_medieval.glb"
	var ps := load(actual_path) as PackedScene
	var inst := ps.instantiate() as Node3D
	wrapper.add_child(inst)

	var skel := inst.get_node_or_null("RootNode/CharacterArmature/Skeleton3D") as Skeleton3D
	var arm_node := inst.get_node_or_null("RootNode/CharacterArmature") as Node3D
	var arm_scale := arm_node.scale.y if arm_node != null else 1.0
	var inv_s := 1.0 / maxf(arm_scale, 0.001)

	var ap := AnimationPlayer.new()
	ap.name = "HumanoidAnimPlayer"
	ap.root_node = NodePath("..")
	inst.add_child(ap)

	if skel != null:
		var lib := get_humanoid_library(skel)
		ap.add_animation_library("", lib)
		if ap.has_animation("Idle_Sword") and with_wooden_staff:
			ap.play("Idle_Sword")
		elif ap.has_animation("Idle_Neutral"):
			ap.play("Idle_Neutral")

		if role_style == "moses":
			_apply_moses_shepherd_style(inst, skel, inv_s, with_wooden_staff)
		elif role_style in ["adam", "eve"]:
			_build_eden_pre_fall_body(inst, skel, inv_s, role_style == "eve")

	return {
		"root": wrapper,
		"visual_3d": inst,
		"anim": ap,
		"skel": skel,
	}


static func setup_animal(model_path: String, scale_vec: Vector3, wool_tint: Color = Color(1, 1, 1, 1)) -> Dictionary:
	var wrapper := Node3D.new()
	var ps := load(model_path) as PackedScene
	var inst := ps.instantiate() as Node3D
	inst.scale = scale_vec
	wrapper.add_child(inst)

	var ap := _find_anim_player(inst)
	if ap != null:
		for an in ap.get_animation_list():
			if "Walk" in an or "Idle" in an or "Eating" in an or "Gallop" in an or "Fly" in an or "stork" in an:
				var a := ap.get_animation(an)
				if a != null:
					a.loop_mode = Animation.LOOP_LINEAR
	_apply_animal_shading(inst, wool_tint)

	return {
		"root": wrapper,
		"visual_3d": inst,
		"anim": ap,
	}


# ================= 摩西（出 3:1; 4:2）：旷野粗毛织袍 + 牧人头巾 + 朴素天然木牧羊杖（零王冠、零魔法发光） =================
static func _apply_moses_shepherd_style(inst: Node3D, skel: Skeleton3D, inv_s: float, with_staff: bool) -> void:
	_style_moses_meshes(inst)

	# 头部挂载朴素旷野牧人粗麻头巾与垂披（遮盖头顶原王冠位置）
	var head_att := BoneAttachment3D.new()
	head_att.bone_name = "Head"
	skel.add_child(head_att)
	var cloth_root := Node3D.new()
	cloth_root.scale = Vector3.ONE * inv_s
	head_att.add_child(cloth_root)

	var cloth_mat := StandardMaterial3D.new()
	cloth_mat.albedo_color = Color(0.68, 0.58, 0.44)
	cloth_mat.roughness = 0.95

	var band_mat := StandardMaterial3D.new()
	band_mat.albedo_color = Color(0.36, 0.25, 0.16)
	band_mat.roughness = 0.94

	var cap := MeshInstance3D.new()
	var cs := SphereMesh.new()
	cs.radius = 0.165
	cs.height = 0.25
	cap.mesh = cs
	cap.position = Vector3(0.0, 0.145, 0.015)
	cap.material_override = cloth_mat
	cloth_root.add_child(cap)

	var drape := MeshInstance3D.new()
	var db := BoxMesh.new()
	db.size = Vector3(0.28, 0.28, 0.18)
	drape.mesh = db
	drape.position = Vector3(0.0, 0.02, -0.07)
	drape.material_override = cloth_mat
	cloth_root.add_child(drape)

	var rope := MeshInstance3D.new()
	var tr := TorusMesh.new()
	tr.inner_radius = 0.125
	tr.outer_radius = 0.150
	rope.mesh = tr
	rope.position = Vector3(0.0, 0.15, -0.005)
	rope.material_override = band_mat
	cloth_root.add_child(rope)

	if with_staff:
		var attach := BoneAttachment3D.new()
		attach.bone_name = "Hand.R"
		skel.add_child(attach)
		attach.add_child(_build_plain_wooden_shepherd_staff(inv_s))


static func _style_moses_meshes(node: Node) -> void:
	if node is MeshInstance3D:
		var mi := node as MeshInstance3D
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		if mi.mesh != null:
			for s in range(mi.mesh.get_surface_count()):
				var orig := mi.get_active_material(s)
				if orig is StandardMaterial3D:
					var mname := orig.resource_name
					# 彻底裁切隐藏 King_Head 的金属王冠表面（Gold），含阴影通道！
					if mname == "Gold" and "Head" in mi.name:
						var trans := StandardMaterial3D.new()
						trans.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
						trans.alpha_scissor_threshold = 0.5
						trans.albedo_color = Color(0, 0, 0, 0)
						mi.set_surface_override_material(s, trans)
						continue

					var dup := (orig as StandardMaterial3D).duplicate() as StandardMaterial3D
					dup.metallic = 0.0
					dup.roughness = 0.94
					if mname == "Blue":
						dup.albedo_color = Color(0.48, 0.34, 0.22) # 粗褐牧人披巾
					elif mname in ["Metal", "Beige"]:
						dup.albedo_color = Color(0.70, 0.61, 0.47) # 未漂染粗羊毛织袍
					elif mname in ["Metal_Dark", "DarkBrown", "Gold"]:
						dup.albedo_color = Color(0.38, 0.26, 0.17) # 粗麻腰束与牧人草鞋底
					elif mname == "Hair_White":
						dup.albedo_color = Color(0.55, 0.52, 0.48) # 花白胡须
					mi.set_surface_override_material(s, dup)
	for c in node.get_children():
		_style_moses_meshes(c)


static func _build_plain_wooden_shepherd_staff(inv_scale: float) -> Node3D:
	# 出 4:2 摩西手里的朴素天然木牧羊杖：无发光、无宝石、无金饰，顶部带自然牧羊弯钩
	var staff_root := Node3D.new()
	staff_root.scale = Vector3.ONE * inv_scale
	staff_root.position = Vector3(0.02, 0.04, 0.02) * inv_scale
	# Hand.R 骨骼局部 +Y 朝向地面，绕 X/Z 翻转约 175° 使牧羊木杖自然竖直立于手中、弯钩朝上
	staff_root.rotation_degrees = Vector3(172.0, 15.0, -8.0)

	var wood_mat := StandardMaterial3D.new()
	wood_mat.albedo_color = Color(0.39, 0.25, 0.14)
	wood_mat.roughness = 0.93
	wood_mat.metallic = 0.0

	var shaft := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.022
	cyl.bottom_radius = 0.018
	cyl.height = 1.82
	shaft.mesh = cyl
	shaft.position = Vector3(0.0, 0.36, 0.0)
	shaft.material_override = wood_mat
	staff_root.add_child(shaft)

	# 顶部天然弯曲木钩（由 4 段渐细短木节自然拼成牧羊弯钩，绝非发光圆环）
	var seg_offsets := [
		{"pos": Vector3(0.02, 1.30, 0.0), "rot": -28.0, "len": 0.12},
		{"pos": Vector3(0.07, 1.37, 0.0), "rot": -75.0, "len": 0.12},
		{"pos": Vector3(0.14, 1.36, 0.0), "rot": -132.0, "len": 0.11},
		{"pos": Vector3(0.17, 1.29, 0.0), "rot": -168.0, "len": 0.09},
	]
	for seg in seg_offsets:
		var smi := MeshInstance3D.new()
		var sc := CylinderMesh.new()
		sc.bottom_radius = 0.019
		sc.top_radius = 0.015
		sc.height = seg["len"]
		smi.mesh = sc
		smi.position = seg["pos"]
		smi.rotation_degrees.z = seg["rot"]
		smi.material_override = wood_mat
		staff_root.add_child(smi)

	return staff_root


# ================= 伊甸园未堕落前始祖（创 1:27; 2:25）：真实五官手足网格 + 零帽/零袍/零鞋 + 自然发丝与园中枝叶含蓄遮映 =================
static func _build_eden_pre_fall_body(inst: Node3D, skel: Skeleton3D, inv_s: float, is_female: bool) -> void:
	var skin_col := Color(0.84, 0.68, 0.53) if is_female else Color(0.79, 0.63, 0.48)
	var skin_mat := StandardMaterial3D.new()
	skin_mat.albedo_color = skin_col
	skin_mat.roughness = 0.84
	skin_mat.metallic = 0.0

	var hair_mat := StandardMaterial3D.new()
	hair_mat.albedo_color = Color(0.16, 0.10, 0.07) if is_female else Color(0.20, 0.13, 0.08)
	hair_mat.roughness = 0.88

	var leaf_mat := StandardMaterial3D.new()
	leaf_mat.albedo_color = Color(0.22, 0.46, 0.18)
	leaf_mat.roughness = 0.88

	var leaf_dark_mat := StandardMaterial3D.new()
	leaf_dark_mat.albedo_color = Color(0.16, 0.36, 0.14)
	leaf_dark_mat.roughness = 0.90

	for child in skel.get_children():
		if child is MeshInstance3D:
			var mi := child as MeshInstance3D
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
			if mi.mesh == null:
				continue
			if "Head" in mi.name:
				for s in range(mi.mesh.get_surface_count()):
					var orig := mi.get_active_material(s)
					if orig is StandardMaterial3D:
						var mname := orig.resource_name
						if (not is_female and mname == "Gold") or (is_female and mname == "Black"):
							var trans := StandardMaterial3D.new()
							trans.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
							trans.alpha_scissor_threshold = 0.5
							trans.albedo_color = Color(0, 0, 0, 0)
							mi.set_surface_override_material(s, trans)
						elif mname in ["Hair_White", "DarkBrown", "White"]:
							mi.set_surface_override_material(s, hair_mat)
						elif mname == "Skin":
							mi.set_surface_override_material(s, skin_mat)
			elif "Feet" in mi.name:
				# 赤足自然肤色（零皮凉鞋）
				for s in range(mi.mesh.get_surface_count()):
					mi.set_surface_override_material(s, skin_mat)
			elif "Body" in mi.name:
				# 肩臂颈部为自然肤色，躯干贴合人体轮廓作自然藤叶遮映（绝无长袖裁剪衣袍或护腕）
				for s in range(mi.mesh.get_surface_count()):
					var orig := mi.get_active_material(s)
					var mname := orig.resource_name if orig != null else ""
					if is_female:
						if mname == "DarkBrown":
							mi.set_surface_override_material(s, leaf_mat)
						else:
							mi.set_surface_override_material(s, skin_mat)
					else:
						mi.set_surface_override_material(s, skin_mat)
			else:
				# 腿部：腰胯贴合自然藤叶，小腿赤裸自然肤色
				for s in range(mi.mesh.get_surface_count()):
					var orig := mi.get_active_material(s)
					var mname := orig.resource_name if orig != null else ""
					if not is_female and mname == "DarkBrown":
						mi.set_surface_override_material(s, leaf_dark_mat)
					else:
						mi.set_surface_override_material(s, skin_mat)

	# 亚当腰间补一圈贴身自然垂叶簇（不遮挡上身与手臂）
	if not is_female and skel.find_bone("Hips") != -1:
		var hatt := BoneAttachment3D.new()
		hatt.bone_name = "Hips"
		skel.add_child(hatt)
		var hh := Node3D.new()
		hh.scale = Vector3.ONE * inv_s
		hatt.add_child(hh)
		var flw_ps := load("res://assets/models/grass_tuft.glb") as PackedScene
		if flw_ps != null:
			for i in range(6):
				var fa := float(i) * (TAU / 6.0)
				var gt := flw_ps.instantiate() as Node3D
				gt.scale = Vector3(0.42, 0.36, 0.42)
				gt.position = Vector3(cos(fa) * 0.12, -0.14, sin(fa) * 0.11)
				gt.rotation = Vector3(PI, fa, 0.0)
				_apply_animal_shading(gt, Color(0.22, 0.48, 0.18))
				hh.add_child(gt)

	# 夏娃头顶与双肩补足柔顺垂肩黑发（替代原兜帽，符合创 2:25 自然发丝遮映）
	if is_female and skel.find_bone("Head") != -1:
		var hatt := BoneAttachment3D.new()
		hatt.bone_name = "Head"
		skel.add_child(hatt)
		var hh := Node3D.new()
		hh.scale = Vector3.ONE * inv_s
		hatt.add_child(hh)

		var crown_hair := MeshInstance3D.new()
		var chs := SphereMesh.new()
		chs.radius = 0.132
		chs.height = 0.24
		crown_hair.mesh = chs
		crown_hair.position = Vector3(0, 0.14, -0.025)
		crown_hair.material_override = hair_mat
		hh.add_child(crown_hair)

		for side in [-1.0, 0.0, 1.0]:
			var lock := MeshInstance3D.new()
			var lcm := CapsuleMesh.new()
			lcm.radius = 0.052 if side != 0.0 else 0.095
			lcm.height = 0.42
			lock.mesh = lcm
			lock.position = Vector3(side * 0.105, -0.03, 0.04 if side != 0.0 else -0.09)
			lock.material_override = hair_mat
			hh.add_child(lock)


static func _style_adam_head(mi: MeshInstance3D) -> void:
	if mi.mesh == null:
		return
	for s in range(mi.mesh.get_surface_count()):
		var orig := mi.get_active_material(s)
		if orig is StandardMaterial3D:
			var mname := orig.resource_name
			if mname == "Gold":
				var trans := StandardMaterial3D.new()
				trans.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
				trans.alpha_scissor_threshold = 0.5
				trans.albedo_color = Color(0, 0, 0, 0)
				mi.set_surface_override_material(s, trans)
			elif mname == "Hair_White":
				var dup := (orig as StandardMaterial3D).duplicate() as StandardMaterial3D
				dup.albedo_color = Color(0.20, 0.13, 0.08) # 亚当深栗色自然须发
				dup.roughness = 0.90
				mi.set_surface_override_material(s, dup)


static func _apply_animal_shading(node: Node, tint: Color) -> void:
	if node is MeshInstance3D:
		var mi := node as MeshInstance3D
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		if mi.mesh != null and tint != Color(1, 1, 1, 1):
			for s in range(mi.mesh.get_surface_count()):
				var orig := mi.get_active_material(s)
				if orig is StandardMaterial3D:
					var dup := (orig as StandardMaterial3D).duplicate() as StandardMaterial3D
					dup.albedo_color = dup.albedo_color.lerp(tint, 0.28)
					dup.roughness = 0.84
					mi.set_surface_override_material(s, dup)
	for c in node.get_children():
		_apply_animal_shading(c, tint)


static func _find_anim_player(n: Node) -> AnimationPlayer:
	if n is AnimationPlayer:
		return n as AnimationPlayer
	for c in n.get_children():
		var r := _find_anim_player(c)
		if r != null:
			return r
	return null
