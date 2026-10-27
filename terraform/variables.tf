variable "aws_region" {
  description = "AWS region (Learner Lab allows us-east-1 or us-west-2)"
  type        = string
  default     = "us-east-1"
}

variable "cluster_name" {
  description = "EKS cluster name"
  type        = string
  default     = "achat-eks"
}

variable "kubernetes_version" {
  description = "EKS Kubernetes version (standard support; local kubectl 1.36 and Jenkins kubectl 1.35 are within one minor version)"
  type        = string
  default     = "1.36"
}

variable "vpc_cidr" {
  description = "VPC IP range"
  type        = string
  default     = "10.0.0.0/16"
}

variable "public_subnet_cidrs" {
  description = "Public subnet CIDRs (one per availability zone, at least 2)"
  type        = list(string)
  default     = ["10.0.1.0/24", "10.0.2.0/24"]

  validation {
    condition     = length(var.public_subnet_cidrs) >= 2
    error_message = "EKS requires at least 2 subnets in different availability zones."
  }
}

variable "node_group_name" {
  description = "Managed node group name"
  type        = string
  default     = "achat-nodes"
}

variable "node_instance_type" {
  description = "EC2 instance type of the nodes"
  type        = string
  default     = "t3.medium"
}

variable "node_desired_size" {
  description = "Desired number of nodes"
  type        = number
  default     = 2
}

variable "node_min_size" {
  description = "Minimum number of nodes"
  type        = number
  default     = 1
}

variable "node_max_size" {
  description = "Maximum number of nodes"
  type        = number
  default     = 3
}

variable "exposed_node_ports" {
  description = "NodePorts opened on the nodes: 30000 = backend, 30001 = frontend, 30090 = per-node metrics endpoint scraped by Prometheus"
  type        = list(number)
  default     = [30000, 30001, 30090]
}

variable "allowed_cidr" {
  description = "CIDR allowed to reach the NodePorts (public demo app; restrict to your IP/32 if needed)"
  type        = string
  default     = "0.0.0.0/0"
}
