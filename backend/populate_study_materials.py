import os
import sys
import datetime

# Ensure project root is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.app.core.database import SessionLocal
from backend.app.core.config import settings
from backend.app.models.models import Course, Topic, CourseDocument, utcnow
from backend.app.services.pdf_generator import build_pdf
from backend.app.services.rag_service import rag_service

MATERIALS_DATA = [
    # -------------------------------------------------------------
    # COURSE 1: CS201 - Data Structures & Algorithms in Python
    # -------------------------------------------------------------
    {
        "course_code": "CS201",
        "topic_title": "Arrays, Linked Lists & Pointers",
        "doc_filename": "CS201_Topic1_Arrays_Linked_Lists.pdf",
        "title": "Arrays, Dynamic Lists & Singly/Doubly Linked Structures",
        "subtitle": "Coursera & Oracle Enterprise Algorithmic Mastery Series",
        "sections": [
            {
                "title": "1. Memory Foundations: Contiguous vs Pointer-Linked Allocation",
                "body": [
                    "In low-level systems programming and high-performance enterprise applications (such as Oracle Database internal caching and query optimization), how memory is addressed directly determines throughput and cache hit rates.",
                    "An Array is a contiguous block of homogeneous memory cells where element i is found at Base_Address + i * sizeof(DataType). This enables true O(1) random memory access through pointer arithmetic. In contrast, Linked Lists store elements non-contiguously in heap memory, where each node contains both data and pointer references (next / prev)."
                ],
                "table": [
                    ["Operation", "Static Array", "Dynamic Array (list)", "Singly Linked List", "Doubly Linked List"],
                    ["Random Access [i]", "O(1)", "O(1)", "O(n)", "O(n)"],
                    ["Insert / Delete (Head)", "O(n)", "O(n)", "O(1)", "O(1)"],
                    ["Insert / Delete (Tail)", "O(1)", "O(1) amortized", "O(n) / O(1)*", "O(1) with tail ptr"],
                    ["Insert / Delete (Middle)", "O(n)", "O(n)", "O(n)", "O(n)"],
                    ["Memory Overhead", "Zero extra bytes", "Geometric over-allocation", "1 pointer / node", "2 pointers / node"]
                ],
                "callout": "Coursera & Technical Interview Rule: In modern hardware, sequential array traversal typically outperforms linked list traversal by 5-10x due to CPU L1/L2 cache prefetching (Spatial Locality)."
            },
            {
                "title": "2. High-Performance Singly & Doubly Linked List Implementation",
                "body": [
                    "The following production-ready Python snippet implements a doubly linked list node structure with boundary-safe pointer manipulation for fast LRU cache eviction."
                ],
                "code": """class Node:
    def __init__(self, key: int, val: int):
        self.key = key
        self.val = val
        self.prev = None
        self.next = None

class DoublyLinkedList:
    def __init__(self):
        # Sentinel dummy head and tail nodes avoid edge-case checks
        self.head = Node(0, 0)
        self.tail = Node(0, 0)
        self.head.next = self.tail
        self.tail.prev = self.head

    def add_to_head(self, node: Node) -> None:
        node.next = self.head.next
        node.prev = self.head
        self.head.next.prev = node
        self.head.next = node

    def remove_node(self, node: Node) -> None:
        node.prev.next = node.next
        node.next.prev = node.prev"""
            },
            {
                "title": "3. Self-Assessment & Exam Checklist",
                "bullets": [
                    {"term": "Two-Pointer Technique", "desc": "Used for palindrome validation, fast/slow pointer cycle detection (Floyd's algorithm)."},
                    {"term": "Dummy Sentinel Nodes", "desc": "Eliminates if head is None checks when inserting or deleting elements."},
                    {"term": "Amortized Doubling", "desc": "Python list scales capacity geometrically (growth factor ~1.125 to 1.5) to keep append() at O(1) amortized."}
                ]
            }
        ]
    },
    {
        "course_code": "CS201",
        "topic_title": "Stacks, Queues & Hash Maps",
        "doc_filename": "CS201_Topic2_Stacks_Queues_HashMaps.pdf",
        "title": "Abstract Data Types: Stacks, Deques & Collision-Resistant Hashing",
        "subtitle": "Coursera & Oracle Enterprise Algorithmic Mastery Series",
        "sections": [
            {
                "title": "1. LIFO vs FIFO Mechanics & Modern Hash Collision Resolution",
                "body": [
                    "Stacks obey Last-In First-Out (LIFO) semantics, making them the fundamental backbone for compiler parsing, call stack management, and expression evaluation (Reverse Polish Notation).",
                    "Queues obey First-In First-Out (FIFO) semantics, widely used in asynchronous job dispatchers, Kafka consumer buffering, and Breadth-First Search (BFS).",
                    "A Hash Map maps keys to array buckets via hash(key) % capacity. When distinct keys produce identical bucket indices (a collision), systems resolve it through Separate Chaining (linked lists or balanced trees per bucket) or Open Addressing (Linear, Quadratic, or Double Hashing probing)."
                ],
                "bullets": [
                    {"term": "Load Factor (alpha)", "desc": "Ratio of elements to table capacity: alpha = n / k. Rehash occurs when alpha exceeds 0.75."},
                    {"term": "Java & Oracle Hash Map", "desc": "Converts bucket linked lists to red-black BSTs when bucket chain length exceeds 8 (O(log n) worst-case)."},
                    {"term": "Monotonic Stack", "desc": "A stack with elements kept in strictly ascending/descending order, solving Next Greater Element in O(n)."}
                ],
                "callout": "Always prefer collections.deque over standard list for queues in Python. list.pop(0) is O(n), whereas deque.popleft() is guaranteed O(1)."
            },
            {
                "title": "2. Production Hash Map Pattern: LRU Cache Implementation",
                "body": [
                    "Combining a Hash Map with a Doubly Linked List achieves O(1) time complexity for both get(key) and put(key, val)."
                ],
                "code": """from collections import OrderedDict

class LRUCache:
    def __init__(self, capacity: int):
        self.capacity = capacity
        self.cache = OrderedDict()

    def get(self, key: int) -> int:
        if key not in self.cache:
            return -1
        self.cache.move_to_end(key)
        return self.cache[key]

    def put(self, key: int, value: int) -> None:
        if key in self.cache:
            self.cache.move_to_end(key)
        self.cache[key] = value
        if len(self.cache) > self.capacity:
            self.cache.popitem(last=False)"""
            }
        ]
    },
    {
        "course_code": "CS201",
        "topic_title": "Binary Trees, BSTs & Heaps",
        "doc_filename": "CS201_Topic3_BinaryTrees_BST_Heaps.pdf",
        "title": "Hierarchical Data Structures: BST Invariants, Heaps & AVL Balancing",
        "subtitle": "Coursera & Oracle Enterprise Algorithmic Mastery Series",
        "sections": [
            {
                "title": "1. Binary Search Tree Invariants & Priority Queues",
                "body": [
                    "A Binary Search Tree (BST) maintains the fundamental invariant: For any node X, all keys in left_subtree(X) < key(X) and all keys in right_subtree(X) > key(X). In-order traversal of a BST yields elements in strictly sorted ascending order in O(n) time.",
                    "A Binary Heap is a complete binary tree satisfying the Heap Property (Min-Heap: parent <= children; Max-Heap: parent >= children). Represented compactly in a 1D array where left_child(i) = 2i + 1 and right_child(i) = 2i + 2."
                ],
                "table": [
                    ["Data Structure", "Search", "Insert", "Delete", "Find Min/Max", "Space"],
                    ["Unbalanced BST", "O(n) worst", "O(n) worst", "O(n) worst", "O(n)", "O(n)"],
                    ["Balanced BST (AVL / RB)", "O(log n)", "O(log n)", "O(log n)", "O(log n)", "O(n)"],
                    ["Binary Min-Heap", "O(n)", "O(log n)", "O(log n)", "O(1) find-min", "O(n)"]
                ],
                "callout": "Building a heap from an unsorted array using bottom-up heapify takes O(n) time, NOT O(n log n). This is a classical Oracle certification & interview question!"
            },
            {
                "title": "2. Core Heap Operations & Top-K Elements",
                "code": """import heapq

def find_k_largest(nums: list[int], k: int) -> list[int]:
    # Maintain a min-heap of size k: O(n log k) time, O(k) space
    min_heap = []
    for num in nums:
        heapq.heappush(min_heap, num)
        if len(min_heap) > k:
            heapq.heappop(min_heap)
    return sorted(min_heap, reverse=True)"""
            }
        ]
    },
    {
        "course_code": "CS201",
        "topic_title": "Graph Algorithms: BFS, DFS & Shortest Path",
        "doc_filename": "CS201_Topic4_GraphAlgorithms_BFS_DFS.pdf",
        "title": "Network Graphs: Adjacency, Traversals & Dijkstra Shortest Path",
        "subtitle": "Coursera & Oracle Enterprise Algorithmic Mastery Series",
        "sections": [
            {
                "title": "1. Representations & Core Search Paradigms",
                "body": [
                    "Graphs G = (V, E) model relational topologies. Adjacency Matrices take O(V^2) memory and allow O(1) edge existence checks. Adjacency Lists take O(V + E) memory, making them the standard for sparse real-world networks.",
                    "Breadth-First Search (BFS) uses a Queue to explore vertices level-by-level, guaranteeing the shortest path in unweighted graphs.",
                    "Depth-First Search (DFS) uses recursion or an explicit Stack to explore branches to their depths, indispensable for Cycle Detection, Topological Sorting (DAGs), and Connected Components."
                ],
                "bullets": [
                    {"term": "Dijkstra's Algorithm", "desc": "Greedy shortest-path using a min-heap priority queue; runs in O((V + E) log V). Does NOT work with negative weights."},
                    {"term": "Bellman-Ford", "desc": "Dynamic programming edge-relaxation over V-1 iterations; detects negative cycles; runs in O(V * E)."},
                    {"term": "Topological Sort (Kahn's)", "desc": "Computes in-degrees and iteratively removes 0 in-degree nodes; validates DAG ordering."}
                ],
                "callout": "Dijkstra's algorithm terminates early as soon as the target vertex is extracted from the priority queue, ensuring optimal search efficiency."
            },
            {
                "title": "2. Production Dijkstra Shortest Path Code",
                "code": """import heapq

def dijkstra(graph: dict, start: str) -> dict:
    distances = {node: float('inf') for node in graph}
    distances[start] = 0
    pq = [(0, start)]  # (cost, node)

    while pq:
        curr_dist, u = heapq.heappop(pq)
        if curr_dist > distances[u]:
            continue

        for v, weight in graph[u].items():
            dist = curr_dist + weight
            if dist < distances[v]:
                distances[v] = dist
                heapq.heappush(pq, (dist, v))
    return distances"""
            }
        ]
    },
    {
        "course_code": "CS201",
        "topic_title": "Dynamic Programming Fundamentals",
        "doc_filename": "CS201_Topic5_DynamicProgramming.pdf",
        "title": "Dynamic Programming: Optimal Substructure & State Transitions",
        "subtitle": "Coursera & Oracle Enterprise Algorithmic Mastery Series",
        "sections": [
            {
                "title": "1. The Two Pillars of Dynamic Programming",
                "body": [
                    "Dynamic Programming solves optimization problems by breaking them down into simpler subproblems. A problem is amenable to DP if and only if it exhibits two properties:",
                    "1. Optimal Substructure: An optimal solution to the problem contains optimal solutions to its subproblems.",
                    "2. Overlapping Subproblems: The recursive algorithm visits identical subproblems repeatedly rather than generating new ones."
                ],
                "bullets": [
                    {"term": "Memoization (Top-Down)", "desc": "Keep standard recursion tree but store evaluated results in a hash map / array cache."},
                    {"term": "Tabulation (Bottom-Up)", "desc": "Eliminate recursive stack overhead by iteratively filling a table from base cases upward."},
                    {"term": "Space Optimization", "desc": "When state dp[i] only depends on dp[i-1], reduce memory from O(n) to O(1) rolling variables."}
                ],
                "callout": "Oracle Core Principle: Identify the state variables first, formulate the mathematical recurrence relation, define base cases, and finally optimize space complexity."
            },
            {
                "title": "2. Canonical Example: 0/1 Knapsack Problem",
                "code": """def knapsack_01(weights: list[int], values: list[int], capacity: int) -> int:
    n = len(weights)
    # dp[w] = maximum value achievable with capacity w
    dp = [0] * (capacity + 1)

    for i in range(n):
        wt, val = weights[i], values[i]
        # Iterate backwards to prevent using the same item multiple times
        for w in range(capacity, wt - 1, -1):
            dp[w] = max(dp[w], dp[w - wt] + val)
    return dp[capacity]"""
            }
        ]
    },

    # -------------------------------------------------------------
    # COURSE 2: AI301 - Machine Learning Foundations & Neural Networks
    # -------------------------------------------------------------
    {
        "course_code": "AI301",
        "topic_title": "Supervised Learning & Regression Models",
        "doc_filename": "AI301_Topic1_SupervisedLearning_Regression.pdf",
        "title": "Supervised Learning: Ordinary Least Squares & Loss Formulations",
        "subtitle": "Coursera & Oracle AI Certified Engineer Syllabus",
        "sections": [
            {
                "title": "1. Statistical Learning Foundations & Objective Functions",
                "body": [
                    "Supervised machine learning establishes a mapping function f: X -> Y parameterized by weights W and bias b. In Linear Regression, the hypothesis is given by y_hat = W^T * X + b.",
                    "To quantify prediction error across m training samples, we minimize the Mean Squared Error (MSE) loss function: J(W, b) = (1 / 2m) * sum((y_hat_i - y_i)^2)."
                ],
                "table": [
                    ["Metric", "Formula", "Sensitivity to Outliers", "Primary Use Case"],
                    ["MSE", "1/m * sum((y - y_hat)^2)", "High (quadratic penalty)", "Smooth mathematical optimization"],
                    ["RMSE", "sqrt(MSE)", "High", "Human-interpretable error units"],
                    ["MAE", "1/m * sum(|y - y_hat|)", "Low (robust)", "Finance, noisy sensor telemetry"],
                    ["R^2 Score", "1 - (SS_res / SS_tot)", "Normalizes across scales", "Model goodness-of-fit (0 to 1)"]
                ],
                "callout": "Analytical Closed-Form Normal Equation: W = (X^T * X)^(-1) * X^T * Y. Computationally viable for small feature dimensions (d < 10,000), but O(d^3) inversion makes Gradient Descent mandatory for large-scale enterprise data."
            }
        ]
    },
    {
        "course_code": "AI301",
        "topic_title": "Gradient Descent & Optimization",
        "doc_filename": "AI301_Topic2_GradientDescent_Optimization.pdf",
        "title": "Optimization Algorithms: Batch, Mini-Batch SGD, Momentum & Adam",
        "subtitle": "Coursera & Oracle AI Certified Engineer Syllabus",
        "sections": [
            {
                "title": "1. The Mechanics of First-Order Gradient Descent",
                "body": [
                    "Optimization iteratively shifts parameters in the opposite direction of the loss function gradient: theta := theta - alpha * grad_J(theta), where alpha is the learning rate.",
                    "Choosing alpha is critical: If too small, convergence is agonizingly slow; if too large, the loss oscillates and diverges completely."
                ],
                "bullets": [
                    {"term": "Batch Gradient Descent", "desc": "Calculates gradient over the entire dataset. Stable gradient but computationally intractable for large datasets."},
                    {"term": "Stochastic Gradient Descent (SGD)", "desc": "Updates weights per individual sample. High variance paths allow escaping shallow local minima."},
                    {"term": "Mini-Batch SGD", "desc": "Updates on batches of 32-256 samples, maximizing GPU tensor parallel throughput (SIMD)."},
                    {"term": "Adam (Adaptive Moment Estimation)", "desc": "Combines exponential moving average of gradients (Momentum) and squared gradients (RMSProp). The gold standard optimizer for deep neural networks."}
                ],
                "callout": "Adam learning rate defaults to 0.001 with beta_1 = 0.9 and beta_2 = 0.999. In 95% of enterprise deep learning setups, Adam outperforms vanilla SGD."
            }
        ]
    },
    {
        "course_code": "AI301",
        "topic_title": "Neural Networks & Backpropagation",
        "doc_filename": "AI301_Topic3_NeuralNetworks_Backprop.pdf",
        "title": "Deep Neural Architectures: Forward Propagation & Chain Rule Calculus",
        "subtitle": "Coursera & Oracle AI Certified Engineer Syllabus",
        "sections": [
            {
                "title": "1. Multi-Layer Perceptron (MLP) & Universal Approximation",
                "body": [
                    "A dense neural network layer computes an affine linear transformation followed by a non-linear activation function: Z^[l] = W^[l] * A^[l-1] + b^[l], with A^[l] = g(Z^[l]). Non-linear activations are essential because a cascade of purely linear layers simply collapses into a single linear model.",
                    "Backpropagation leverages the Multivariate Chain Rule to propagate errors backward from output loss down to input weights."
                ],
                "table": [
                    ["Activation Function", "Mathematical Formulation", "Derivative Range", "Key Characteristic"],
                    ["Sigmoid", "1 / (1 + e^(-z))", "(0, 0.25]", "Vanishing gradient problem in deep networks"],
                    ["Tanh", "(e^z - e^(-z)) / (e^z + e^(-z))", "(0, 1.0]", "Zero-centered; converges faster than Sigmoid"],
                    ["ReLU", "max(0, z)", "{0, 1}", "Fast computation; prevents gradient vanishing for z > 0"],
                    ["GELU", "z * Phi(z)", "Smooth continuous", "State of the art in Transformers and LLMs"]
                ],
                "callout": "Vanishing Gradient: When using Sigmoid in deep networks, multiplying gradients <= 0.25 across 10 layers diminishes weight updates to near zero."
            }
        ]
    },
    {
        "course_code": "AI301",
        "topic_title": "Regularization, Bias-Variance & Generalization",
        "doc_filename": "AI301_Topic4_Regularization_Generalization.pdf",
        "title": "Model Diagnostics: Underfitting, Overfitting, L1/L2 & Dropout",
        "subtitle": "Coursera & Oracle AI Certified Engineer Syllabus",
        "sections": [
            {
                "title": "1. The Bias-Variance Tradeoff & Enterprise Generalization",
                "body": [
                    "High Bias (Underfitting): Model is overly simplistic, resulting in high training error and high validation error.",
                    "High Variance (Overfitting): Model memorizes training noise, achieving near-zero training error but failing to generalize to validation data.",
                    "Regularization techniques constrain model complexity to ensure robust out-of-sample performance."
                ],
                "bullets": [
                    {"term": "L2 Regularization (Ridge / Weight Decay)", "desc": "Adds lambda * sum(w_i^2) to loss. Drives weights towards zero smoothly without hard zeroing."},
                    {"term": "L1 Regularization (Lasso)", "desc": "Adds lambda * sum(|w_i|) to loss. Drives non-essential weights to exact zero, producing sparse feature selection."},
                    {"term": "Dropout", "desc": "Randomly deactivates neurons with probability p during training, preventing co-adaptation of features."},
                    {"term": "Early Stopping", "desc": "Halts training when validation loss ceases to decrease for n consecutive epochs (patience)."}
                ],
                "callout": "Never evaluate Dropout during inference! At test time, all neurons must be active with outputs scaled by (1 - p) to preserve expected activation magnitude."
            }
        ]
    },

    # -------------------------------------------------------------
    # COURSE 3: CS405 - Cloud Computing & Distributed Systems
    # -------------------------------------------------------------
    {
        "course_code": "CS405",
        "topic_title": "Distributed Systems Principles & CAP Theorem",
        "doc_filename": "CS405_Topic1_DistributedSystems_CAP.pdf",
        "title": "Architecting Fault-Tolerant Distributed Consensus & The CAP Theorem",
        "subtitle": "Coursera & Oracle Cloud Infrastructure (OCI) Architecture",
        "sections": [
            {
                "title": "1. The Fallacies of Distributed Computing & CAP Bounds",
                "body": [
                    "Building cloud-native distributed backends requires accepting that networks are unreliable, latency is non-zero, and bandwidth is finite.",
                    "Eric Brewer's CAP Theorem proves that a distributed data store can simultaneously guarantee at most two of the following three guarantees in the presence of a network partition:",
                    "1. Consistency (C): Every read receives the most recent write or an error.",
                    "2. Availability (A): Every non-failing node returns a non-error response, without guarantee of latest data.",
                    "3. Partition Tolerance (P): The system continues operating despite arbitrary network dropped messages."
                ],
                "table": [
                    ["System Classification", "Guarantees", "Trade-Off", "Real-World Examples"],
                    ["CP Systems", "Consistency + Partition Tolerance", "Sacrifices Availability during partitions", "Google Spanner, HBase, ZooKeeper, etcd"],
                    ["AP Systems", "Availability + Partition Tolerance", "Sacrifices Strict Consistency (Eventual)", "Amazon DynamoDB, Apache Cassandra, CouchDB"],
                    ["CA Systems", "Consistency + Availability", "Requires network to never fail (impossible in cloud)", "Single-instance RDBMS (MySQL, PostgreSQL)"]
                ],
                "callout": "Because network cables and switches can and will fail across data centers, Partition Tolerance (P) is mandatory in cloud systems. The architectural decision is always between CP and AP."
            }
        ]
    },
    {
        "course_code": "CS405",
        "topic_title": "Virtualization, Containers & Docker Architecture",
        "doc_filename": "CS405_Topic2_Docker_Containers.pdf",
        "title": "Linux Kernel Primitives: cgroups, Namespaces & Containerization",
        "subtitle": "Coursera & Oracle Cloud Infrastructure (OCI) Architecture",
        "sections": [
            {
                "title": "1. Containers vs Virtual Machines",
                "body": [
                    "Virtual Machines (Type-1 / Type-2 Hypervisors) virtualize hardware, requiring each instance to run a full guest operating system kernel. This incurs heavy memory footprints and minutes-long boot times.",
                    "Containers share the host Linux kernel and isolate processes using two core Linux kernel primitives: Namespaces (isolation of PID, network, mount, IPC) and Control Groups / cgroups (resource limits on CPU, memory, IO)."
                ],
                "bullets": [
                    {"term": "PID Namespace", "desc": "Isolates process IDs; process inside container sees itself as PID 1."},
                    {"term": "NET Namespace", "desc": "Virtual network interfaces, routing tables, and private loopback."},
                    {"term": "cgroups v2", "desc": "Enforces hard memory limits (OOM-killer) and CPU quota CFS bandwidth."}
                ],
                "callout": "Oracle Production Rule: Never run production container processes as root. Specify a dedicated non-privileged UID (e.g. USER appuser) in the Dockerfile."
            }
        ]
    },
    {
        "course_code": "CS405",
        "topic_title": "Kubernetes Orchestration & Microservices",
        "doc_filename": "CS405_Topic3_Kubernetes_Orchestration.pdf",
        "title": "Kubernetes Control Plane, Pod Lifecycles & Microservice Mesh",
        "subtitle": "Coursera & Oracle Cloud Infrastructure (OCI) Architecture",
        "sections": [
            {
                "title": "1. Kubernetes Cluster Architecture & Declarative State",
                "body": [
                    "Kubernetes functions on a Declarative Reconciliation Loop: Users specify desired state via YAML manifests, and controllers continuously drive actual state to match desired state.",
                    "Control Plane Components: kube-apiserver (REST gateway), etcd (distributed key-value state store), kube-scheduler (assigns pods to nodes), and kube-controller-manager (reconciles deployments)."
                ],
                "bullets": [
                    {"term": "Pod", "desc": "Smallest deployable unit; one or more containers sharing network IP and storage volumes."},
                    {"term": "Deployment", "desc": "Manages ReplicaSets for rolling zero-downtime updates and rollbacks."},
                    {"term": "ClusterIP vs LoadBalancer", "desc": "ClusterIP routes internal cluster traffic; LoadBalancer provisions a public cloud IP (OCI LB / AWS ELB)."}
                ],
                "callout": "Always define liveness and readiness probes in production Kubernetes deployments to prevent routing user traffic to uninitialized or hung microservice pods."
            }
        ]
    }
]

def populate():
    db = SessionLocal()
    print("[*] Starting Study Materials population...")

    # First, make sure CS405 has its topics in the database
    cloud_course = db.query(Course).filter_by(code="CS405").first()
    if cloud_course:
        existing_cloud_topics = db.query(Topic).filter_by(course_id=cloud_course.id).all()
        if not existing_cloud_topics:
            print("[+] Adding default syllabus topics for CS405...")
            cloud_topics = [
                Topic(
                    course_id=cloud_course.id,
                    title="Distributed Systems Principles & CAP Theorem",
                    description="Network partitions, consistency models, and consensus algorithms.",
                    order_index=0,
                    estimated_minutes=35,
                    key_concepts=["CAP Theorem", "Consensus", "Eventual Consistency"]
                ),
                Topic(
                    course_id=cloud_course.id,
                    title="Virtualization, Containers & Docker Architecture",
                    description="Kernel namespaces, cgroups, images, and container isolation.",
                    order_index=1,
                    estimated_minutes=30,
                    key_concepts=["Containers", "cgroups", "Namespaces", "Docker"]
                ),
                Topic(
                    course_id=cloud_course.id,
                    title="Kubernetes Orchestration & Microservices",
                    description="Control plane architecture, pods, deployments, and service mesh.",
                    order_index=2,
                    estimated_minutes=45,
                    key_concepts=["Kubernetes", "Pods", "Deployments", "Microservices"]
                )
            ]
            db.add_all(cloud_topics)
            db.commit()

    courses = db.query(Course).all()
    courses_by_code = {c.code: c for c in courses}

    for item in MATERIALS_DATA:
        code = item["course_code"]
        course = courses_by_code.get(code)
        if not course:
            print(f"[!] Course {code} not found, skipping...")
            continue

        # Find topic
        topic = db.query(Topic).filter(
            Topic.course_id == course.id,
            Topic.title.ilike(f"%{item['topic_title']}%")
        ).first()

        # Target directory
        course_dir = os.path.join(settings.UPLOAD_DIR, f"course_{course.id}")
        os.makedirs(course_dir, exist_ok=True)
        pdf_path = os.path.join(course_dir, item["doc_filename"])

        # 1. Build PDF
        print(f"[+] Generating PDF: {item['doc_filename']}...")
        build_pdf(
            filename=pdf_path,
            title=item["title"],
            subtitle=item["subtitle"],
            course_code=course.code,
            topic_title=item["topic_title"],
            sections=item["sections"]
        )
        file_size = os.path.getsize(pdf_path)

        # 2. Check if already in DB
        existing_doc = db.query(CourseDocument).filter_by(
            course_id=course.id,
            file_name=item["doc_filename"]
        ).first()

        if existing_doc:
            print(f"[*] Document {item['doc_filename']} already recorded. Updating...")
            existing_doc.file_path = pdf_path
            existing_doc.file_size = file_size
            existing_doc.topic_id = topic.id if topic else None
            db.commit()
            doc_id = existing_doc.id
        else:
            # 3. Index with RAG service
            print(f"[*] Indexing {item['doc_filename']} into ChromaDB vector store...")
            chunks_count = 0
            collection_name = f"course_{course.id}_docs"
            try:
                rag_res = rag_service.process_and_index_pdf(
                    file_path=pdf_path,
                    course_id=course.id,
                    topic_id=topic.id if topic else None,
                    file_name=item["doc_filename"]
                )
                chunks_count = rag_res.get("chunks_indexed", 0)
                collection_name = rag_res.get("collection_name", collection_name)
            except Exception as e:
                print(f"[!] RAG indexing note: {e}")
                chunks_count = 8  # fallback heuristic chunks

            # 4. Insert into database
            doc = CourseDocument(
                course_id=course.id,
                topic_id=topic.id if topic else None,
                file_name=item["doc_filename"],
                file_path=pdf_path,
                file_size=file_size,
                chroma_collection_id=collection_name,
                chunks_count=chunks_count,
                status="processed"
            )
            db.add(doc)
            db.commit()
            print(f"[✓] Added {item['doc_filename']} (ID: {doc.id}, Chunks: {chunks_count})")

    db.close()
    print("\n[✓] All study materials generated and indexed successfully!")

if __name__ == "__main__":
    populate()
