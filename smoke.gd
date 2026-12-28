extends SceneTree
# Запуск из каталога архива через godot --headless --path project -s ../smoke.gd
func _initialize():
    call_deferred("_test")

func _test():
    var content = load("res://scenes/ContentService.gd").new()
    if not content.load_snapshot():
        push_error("SNAPSHOT LOAD FAILED")
        quit(1)
        return
    print("CONTENT heroes=",content.list_heroes().size()," skills=",content.list_skills().size()," dungeons=",content.list_dungeons().size()," enemies=",content.list_enemies().size())
    var sim = load("res://scenes/CombatSimulator.gd").new()
    sim.set_content_service(content)
    var run = load("res://scenes/RunController.gd").new(content,sim)
    root.add_child(run)
    var state = run.start_run("dungeon_rat_nest", 1060, "offline_smoke", "hero_rogue")
    print("RUN rooms=",state.get("total_rooms",0)," floor=",not state.get("dungeon_floor",{}).is_empty())
    var rng = RandomNumberGenerator.new()
    rng.seed = 1060
    var battle = sim.start_encounter({"hp":200.0, "attack":30.0, "attack_speed":1.0, "accuracy":100.0}, {"hp":80.0, "attack":5.0, "attack_speed":1.0})
    for i in range(1200):
        sim.advance_step(battle, rng)
        if battle.winner!="": break
    print("COMBAT steps=",battle.sim_step," winner=",battle.winner," hp=",battle.hero.hp," enemy_hp=",battle.enemies[0].hp)
    run.free()
    quit(0 if battle.winner!="" and state.get("total_rooms",0)>0 else 1)
