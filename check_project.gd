extends SceneTree
func _initialize():
    call_deferred("_test")
func _test():
    var ok=0
    var checks=JSON.parse_string(FileAccess.get_file_as_string(ProjectSettings.globalize_path("res://").trim_suffix("/").get_base_dir().path_join("CHECKLIST.json")))
    var items=checks.scripts
    for name in items:
        var sc=load(name)
        if sc and sc.can_instantiate():ok+=1
        else:print("INVALID ",name)
    print("SCRIPTS ",ok," / ",items.size())
    var paths=checks.text
    var count=0
    var scenes=0
    var expected_scenes=0
    for name in paths:
        if name.ends_with(".tscn"):expected_scenes+=1
        var item=load("res://"+name)
        if item:count+=1
        else:print("INVALID ",name)
        if item is PackedScene:
            var obj=item.instantiate()
            if obj:
                scenes+=1
                obj.free()
    print("SAVED RESOURCES ",count," / ",paths.size()," INSTANTIATED ",scenes)
    for name in ["StudioIntro","Main"]:
        var scene=load("res://scenes/"+name+".tscn").instantiate()
        root.add_child(scene)
        current_scene=scene
        for n in 20:
            await process_frame
        print("LOADED ",scene.name," ",scene.is_node_ready()," ",scene.get_child_count()," children ",get_node_count()," nodes")
        current_scene=null
        scene.queue_free()
        for n in 6:
            await process_frame
    var binaries=0
    for file in checks.binary:
        if load(file):binaries+=1
    print("BINARY ",binaries," / ",checks.binary.size())
    quit(0 if ok==items.size() and count==paths.size() and binaries==checks.binary.size() and expected_scenes>0 and scenes==expected_scenes else 1)
