export type Language = "ts" | "rust";

export type Problem = {
  id: string;
  title: string;
  difficulty: "easy" | "medium";
  topic: string;
  description: string;
  keyIdea: string;
  time: string;
  space: string;
  code: Record<Language, string>;
};

export const LANGUAGES: { value: Language; label: string; indent: number }[] = [
  { value: "ts", label: "TypeScript", indent: 2 },
  { value: "rust", label: "Rust", indent: 4 },
];

// Snippets are written as they'd be formatted by prettier (TS, 2 spaces)
// and rustfmt (Rust, 4 spaces). Keep lines short enough to fit the view.
export const PROBLEMS: Problem[] = [
  {
    id: "two-sum",
    title: "Two Sum",
    difficulty: "easy",
    topic: "hash map",
    description:
      "Given an array of numbers and a target, return the indices of the two numbers that add up to the target.",
    keyIdea:
      "Walk the array once. For each number, check whether its complement (target - num) was already seen; a hash map from value to index makes that check O(1).",
    time: "O(n)",
    space: "O(n)",
    code: {
      ts: `function twoSum(nums: number[], target: number): [number, number] | null {
  const seen = new Map<number, number>();

  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    const j = seen.get(need);
    if (j !== undefined) {
      return [j, i];
    }
    seen.set(nums[i], i);
  }

  return null;
}`,
      rust: `use std::collections::HashMap;

fn two_sum(nums: &[i32], target: i32) -> Option<(usize, usize)> {
    let mut seen: HashMap<i32, usize> = HashMap::new();

    for (i, &num) in nums.iter().enumerate() {
        if let Some(&j) = seen.get(&(target - num)) {
            return Some((j, i));
        }
        seen.insert(num, i);
    }

    None
}`,
    },
  },
  {
    id: "valid-parentheses",
    title: "Valid Parentheses",
    difficulty: "easy",
    topic: "stack",
    description:
      "Given a string of brackets ()[]{}, decide whether every opening bracket is closed by the same type in the correct order.",
    keyIdea:
      "Push openers onto a stack. Each closer must match the most recent unmatched opener, which is exactly the top of the stack. The string is valid if the stack ends empty.",
    time: "O(n)",
    space: "O(n)",
    code: {
      ts: `function isValid(s: string): boolean {
  const pairs: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
  const stack: string[] = [];

  for (const ch of s) {
    if (ch === "(" || ch === "[" || ch === "{") {
      stack.push(ch);
    } else if (stack.pop() !== pairs[ch]) {
      return false;
    }
  }

  return stack.length === 0;
}`,
      rust: `fn is_valid(s: &str) -> bool {
    let mut stack: Vec<char> = Vec::new();

    for ch in s.chars() {
        match ch {
            '(' => stack.push(')'),
            '[' => stack.push(']'),
            '{' => stack.push('}'),
            _ => {
                if stack.pop() != Some(ch) {
                    return false;
                }
            }
        }
    }

    stack.is_empty()
}`,
    },
  },
  {
    id: "binary-search",
    title: "Binary Search",
    difficulty: "easy",
    topic: "binary search",
    description:
      "Given a sorted array and a target, return the index of the target, or report that it is missing.",
    keyIdea:
      "Keep a window [lo, hi] that must contain the target if it exists. Compare with the middle element and discard the half that can't contain it, halving the window each step.",
    time: "O(log n)",
    space: "O(1)",
    code: {
      ts: `function binarySearch(nums: number[], target: number): number {
  let lo = 0;
  let hi = nums.length - 1;

  while (lo <= hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (nums[mid] === target) {
      return mid;
    } else if (nums[mid] < target) {
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  return -1;
}`,
      rust: `fn binary_search(nums: &[i32], target: i32) -> Option<usize> {
    let (mut lo, mut hi) = (0, nums.len());

    while lo < hi {
        let mid = lo + (hi - lo) / 2;
        if nums[mid] == target {
            return Some(mid);
        } else if nums[mid] < target {
            lo = mid + 1;
        } else {
            hi = mid;
        }
    }

    None
}`,
    },
  },
  {
    id: "reverse-linked-list",
    title: "Reverse Linked List",
    difficulty: "easy",
    topic: "linked list",
    description: "Reverse a singly linked list and return the new head.",
    keyIdea:
      "Walk the list with two pointers, prev and curr. Save curr.next, point curr back at prev, then step both forward. When curr runs off the end, prev is the new head.",
    time: "O(n)",
    space: "O(1)",
    code: {
      ts: `class ListNode {
  constructor(
    public val: number,
    public next: ListNode | null = null,
  ) {}
}

function reverseList(head: ListNode | null): ListNode | null {
  let prev: ListNode | null = null;
  let curr = head;

  while (curr !== null) {
    const next = curr.next;
    curr.next = prev;
    prev = curr;
    curr = next;
  }

  return prev;
}`,
      rust: `struct ListNode {
    val: i32,
    next: Option<Box<ListNode>>,
}

fn reverse_list(head: Option<Box<ListNode>>) -> Option<Box<ListNode>> {
    let mut prev = None;
    let mut curr = head;

    while let Some(mut node) = curr {
        curr = node.next.take();
        node.next = prev;
        prev = Some(node);
    }

    prev
}`,
    },
  },
  {
    id: "max-subarray",
    title: "Maximum Subarray",
    difficulty: "medium",
    topic: "dynamic programming",
    description: "Find the contiguous subarray with the largest sum and return that sum.",
    keyIdea:
      "Kadane's algorithm: the best subarray ending here either extends the best one ending at the previous index or starts fresh at this element. Track the best value seen overall.",
    time: "O(n)",
    space: "O(1)",
    code: {
      ts: `function maxSubArray(nums: number[]): number {
  let best = nums[0];
  let current = nums[0];

  for (let i = 1; i < nums.length; i++) {
    current = Math.max(nums[i], current + nums[i]);
    best = Math.max(best, current);
  }

  return best;
}`,
      rust: `fn max_sub_array(nums: &[i32]) -> i32 {
    let mut best = nums[0];
    let mut current = nums[0];

    for &num in &nums[1..] {
        current = num.max(current + num);
        best = best.max(current);
    }

    best
}`,
    },
  },
  {
    id: "merge-intervals",
    title: "Merge Intervals",
    difficulty: "medium",
    topic: "sorting",
    description: "Given a list of [start, end] intervals, merge all overlapping intervals.",
    keyIdea:
      "Sort by start. Then every interval either overlaps the last merged one (extend its end) or starts after it (begin a new merged interval).",
    time: "O(n log n)",
    space: "O(n)",
    code: {
      ts: `function merge(intervals: [number, number][]): [number, number][] {
  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  const result: [number, number][] = [];

  for (const [start, end] of sorted) {
    const last = result[result.length - 1];
    if (last && start <= last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      result.push([start, end]);
    }
  }

  return result;
}`,
      rust: `fn merge(mut intervals: Vec<[i32; 2]>) -> Vec<[i32; 2]> {
    intervals.sort_unstable_by_key(|iv| iv[0]);
    let mut result: Vec<[i32; 2]> = Vec::new();

    for [start, end] in intervals {
        if let Some(last) = result.last_mut() {
            if start <= last[1] {
                last[1] = last[1].max(end);
                continue;
            }
        }
        result.push([start, end]);
    }

    result
}`,
    },
  },
  {
    id: "longest-substring",
    title: "Longest Substring Without Repeats",
    difficulty: "medium",
    topic: "sliding window",
    description:
      "Find the length of the longest substring that contains no repeated characters.",
    keyIdea:
      "Slide a window over the string. Remember where each character was last seen; when the new character already appears inside the window, move the window's start just past it.",
    time: "O(n)",
    space: "O(k), k = distinct characters",
    code: {
      ts: `function lengthOfLongestSubstring(s: string): number {
  const lastSeen = new Map<string, number>();
  let start = 0;
  let best = 0;

  for (let end = 0; end < s.length; end++) {
    const ch = s[end];
    const prev = lastSeen.get(ch);
    if (prev !== undefined && prev >= start) {
      start = prev + 1;
    }
    lastSeen.set(ch, end);
    best = Math.max(best, end - start + 1);
  }

  return best;
}`,
      rust: `use std::collections::HashMap;

fn length_of_longest_substring(s: &str) -> usize {
    let mut last_seen: HashMap<char, usize> = HashMap::new();
    let mut start = 0;
    let mut best = 0;

    for (end, ch) in s.chars().enumerate() {
        if let Some(&prev) = last_seen.get(&ch) {
            if prev >= start {
                start = prev + 1;
            }
        }
        last_seen.insert(ch, end);
        best = best.max(end - start + 1);
    }

    best
}`,
    },
  },
  {
    id: "number-of-islands",
    title: "Number of Islands",
    difficulty: "medium",
    topic: "graph DFS",
    description:
      "Given a grid of '1' (land) and '0' (water), count the islands. Land connects horizontally and vertically.",
    keyIdea:
      "Scan every cell. When you hit unvisited land, that's a new island: count it, then flood-fill (DFS) from it, turning its land to water so it is never counted again.",
    time: "O(rows × cols)",
    space: "O(rows × cols) recursion in the worst case",
    code: {
      ts: `function numIslands(grid: string[][]): number {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  let count = 0;

  const sink = (r: number, c: number): void => {
    if (r < 0 || c < 0 || r >= rows || c >= cols) return;
    if (grid[r][c] !== "1") return;
    grid[r][c] = "0";
    sink(r + 1, c);
    sink(r - 1, c);
    sink(r, c + 1);
    sink(r, c - 1);
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === "1") {
        count++;
        sink(r, c);
      }
    }
  }

  return count;
}`,
      rust: `fn num_islands(mut grid: Vec<Vec<char>>) -> i32 {
    fn sink(grid: &mut [Vec<char>], r: usize, c: usize) {
        if grid[r][c] != '1' {
            return;
        }
        grid[r][c] = '0';
        if r > 0 {
            sink(grid, r - 1, c);
        }
        if r + 1 < grid.len() {
            sink(grid, r + 1, c);
        }
        if c > 0 {
            sink(grid, r, c - 1);
        }
        if c + 1 < grid[r].len() {
            sink(grid, r, c + 1);
        }
    }

    let mut count = 0;
    for r in 0..grid.len() {
        for c in 0..grid[r].len() {
            if grid[r][c] == '1' {
                count += 1;
                sink(&mut grid, r, c);
            }
        }
    }

    count
}`,
    },
  },
  {
    id: "coin-change",
    title: "Coin Change",
    difficulty: "medium",
    topic: "dynamic programming",
    description:
      "Given coin denominations and an amount, return the fewest coins that make up the amount, or -1 if it can't be made.",
    keyIdea:
      "Bottom-up DP: dp[t] is the fewest coins for total t. For each total, try every coin as the last one picked: dp[t] = min(dp[t - coin] + 1). dp[0] = 0.",
    time: "O(amount × coins)",
    space: "O(amount)",
    code: {
      ts: `function coinChange(coins: number[], amount: number): number {
  const dp = new Array<number>(amount + 1).fill(Infinity);
  dp[0] = 0;

  for (let total = 1; total <= amount; total++) {
    for (const coin of coins) {
      if (coin <= total) {
        dp[total] = Math.min(dp[total], dp[total - coin] + 1);
      }
    }
  }

  return dp[amount] === Infinity ? -1 : dp[amount];
}`,
      rust: `fn coin_change(coins: &[usize], amount: usize) -> i32 {
    let mut dp = vec![usize::MAX; amount + 1];
    dp[0] = 0;

    for total in 1..=amount {
        for &coin in coins {
            if coin <= total && dp[total - coin] != usize::MAX {
                dp[total] = dp[total].min(dp[total - coin] + 1);
            }
        }
    }

    if dp[amount] == usize::MAX {
        -1
    } else {
        dp[amount] as i32
    }
}`,
    },
  },
];
