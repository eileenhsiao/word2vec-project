import json
import os
import gensim.downloader as api

print("正在載入模型...")
model = api.load("glove-wiki-gigaword-100")

target_words = [
    "apple", "ocean", "guitar", "castle", "rocket",
    "coffee", "dragon", "camera", "forest", "planet",
    "bridge", "diamond", "pirate", "winter", "desert",
    "robot", "library", "volcano", "penguin", "mirror",
    "anchor", "compass", "thunder", "gallery", "kingdom",
    "lantern", "harvest", "stadium", "glacier", "whisper"
]

os.makedirs("puzzles", exist_ok=True)
puzzle_index = []

for idx, target in enumerate(target_words):
    target = target.lower().strip()
    if target not in model:
        print(f"警告：單字 '{target}' 不在模型中，已跳過。")
        continue

    # 改為只取出最相近的前 1000 個單字
    similar_words = model.most_similar(target, topn=1000)
    
    word_map = {
        target: [100.0, 0]
    }
    
    for rank, (word, score) in enumerate(similar_words, start=1):
        percentage = round(score * 100, 2)
        word_map[word] = [percentage, rank]

    filename = f"puzzle_{idx + 1}.json"
    with open(f"puzzles/{filename}", "w", encoding="utf-8") as f:
        json.dump({
            "id": idx + 1,
            "target": target,
            "top1_score": word_map[similar_words[0][0]][0],
            "top10_score": word_map[similar_words[9][0]][0],
            "top1000_score": word_map[similar_words[999][0]][0],
            "words": word_map
        }, f, ensure_ascii=False)
    
    puzzle_index.append({"id": idx + 1, "file": f"puzzles/{filename}"})
    print(f"已完成第 {idx + 1} 題：{target}")

with open("puzzles/index.json", "w", encoding="utf-8") as f:
    json.dump(puzzle_index, f, ensure_ascii=False, indent=2)

print("前 1000 名版題庫生成完畢！")