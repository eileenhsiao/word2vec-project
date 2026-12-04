import json
import os
import gensim.downloader as api

# 1. 下載並載入英文預訓練詞向量 (約 128MB，首次執行需稍等)
print("正在載入模型...")
model = api.load("glove-wiki-gigaword-100")

# 2. 自訂你的 30 個英文題目 (可自由替換，建議用常見名詞或動詞)
target_words = [
    "apple", "ocean", "guitar", "castle", "rocket",
    "coffee", "dragon", "camera", "forest", "planet",
    "bridge", "diamond", "pirate", "winter", "desert",
    "robot", "library", "volcano", "penguin", "mirror",
    "anchor", "compass", "thunder", "gallery", "kingdom",
    "lantern", "harvest", "stadium", "glacier", "whisper"
]

# 建立存放題庫的資料夾
os.makedirs("puzzles", exist_ok=True)
puzzle_index = []

for idx, target in enumerate(target_words):
    target = target.lower().strip()
    if target not in model:
        print(f"警告：單字 '{target}' 不在模型中，已跳過。")
        continue

    # 取出最相近的前 5000 個單字
    similar_words = model.most_similar(target, topn=5000)
    
    # 建立查詢字典：{ "單字": [相似度百分比, 排名] }
    word_map = {
        target: [100.0, 0]  # 答案本身為 100分，第 0 名
    }
    
    for rank, (word, score) in enumerate(similar_words, start=1):
        # 將餘弦相似度 (-1 ~ 1) 轉為百分比 (0 ~ 100)
        percentage = round(score * 100, 2)
        word_map[word] = [percentage, rank]

    # 儲存單題 JSON
    filename = f"puzzle_{idx + 1}.json"
    with open(f"puzzles/{filename}", "w", encoding="utf-8") as f:
        json.dump({
            "id": idx + 1,
            "target": target, # 正式上線若防作弊可考慮拿掉此欄位，或做簡單編碼
            "top1_score": word_map[similar_words[0][0]][0],
            "top10_score": word_map[similar_words[9][0]][0],
            "top1000_score": word_map[similar_words[999][0]][0],
            "words": word_map
        }, f, ensure_ascii=False)
    
    puzzle_index.append({"id": idx + 1, "file": f"puzzles/{filename}"})
    print(f"已完成第 {idx + 1} 題：{target}")

# 匯出題庫總表，方便前端切換關卡
with open("puzzles/index.json", "w", encoding="utf-8") as f:
    json.dump(puzzle_index, f, ensure_ascii=False, indent=2)

print("全部題庫生成完畢！")