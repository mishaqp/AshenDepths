extends Node
var token := ""
var port := 8096
var busy := false

func send(action: String, data: Dictionary = {}) -> Dictionary:
    if busy:
        return {"error":"Запрос ещё выполняется"}
    busy = true
    var http := HTTPRequest.new()
    add_child(http)
    http.timeout = 4.0
    http.max_redirects = 0
    var headers := PackedStringArray(["Content-Type: application/json"])
    if token != "":
        headers.append("Authorization: Bearer " + token)
    var err := http.request("http://127.0.0.1:%d/api/%s" % [port,action],headers,HTTPClient.METHOD_POST,JSON.stringify(data))
    var reply: Dictionary = {"error":"Запустите сервер Ashen Depths на этом устройстве"}
    if err == OK:
        var response: Array = await http.request_completed
        if response[0] == HTTPRequest.RESULT_SUCCESS:
            var obj = JSON.parse_string(response[3].get_string_from_utf8())
            if obj is Dictionary:
                reply = obj
                if reply.has("token"):
                    token = reply.token
                    reply.erase("token")
    http.queue_free()
    busy = false
    return reply
