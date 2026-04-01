@AGENTS.md

# Harness Workflow

每轮开发默认遵守以下流程：

1. 运行 `./init.ps1 -Check` 或 `./init.sh check`
2. 查看 `task.json`，只选择一个未完成任务
3. 编写代码
4. 运行验证：
   - `npm run lint`
   - `npm run build`
   - `npm run browser:test`
5. 验证通过后：
   - 更新 `feature-list.json` 和 `task.json`
   - 追加 `progress.txt`
   - 再考虑 git commit

如果遇到阻塞：

- 在 `progress.txt` 记录阻塞原因
- 不要把失败任务标记为已完成
