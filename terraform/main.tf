terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "= 6.68.0"
    }
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project   = "achat"
      Owner     = "mohamed"
      ManagedBy = "terraform"
    }
  }
}

# ------------------------------------------------------------------
# AWS Learner Lab: creating IAM roles is not allowed, so the cluster
# and the nodes reuse the pre-created LabRole.
# ------------------------------------------------------------------
data "aws_iam_role" "lab_role" {
  name = "LabRole"
}

# ------------------------------------------------------------------
# EKS cluster (Kubernetes control plane managed by AWS)
# ------------------------------------------------------------------
resource "aws_eks_cluster" "this" {
  name     = var.cluster_name
  role_arn = data.aws_iam_role.lab_role.arn
  version  = var.kubernetes_version

  vpc_config {
    subnet_ids              = aws_subnet.public[*].id
    endpoint_public_access  = true
    endpoint_private_access = false
  }

  # The identity running Terraform (the Learner Lab voclabs role, also used by Jenkins)
  # becomes cluster admin, so kubectl works right after `aws eks update-kubeconfig`.
  access_config {
    authentication_mode                         = "API_AND_CONFIG_MAP"
    bootstrap_cluster_creator_admin_permissions = true
  }

  tags = {
    Name = var.cluster_name
  }

  # The network must be fully ready before the cluster is created
  depends_on = [aws_route_table_association.public]
}

# ------------------------------------------------------------------
# Managed node group (EC2 instances that run the pods)
# Public subnets: nodes get a public IP, so NodePort services are reachable
# and images are pulled from Docker Hub without a NAT gateway.
# ------------------------------------------------------------------
resource "aws_eks_node_group" "this" {
  cluster_name    = aws_eks_cluster.this.name
  node_group_name = var.node_group_name
  node_role_arn   = data.aws_iam_role.lab_role.arn
  subnet_ids      = aws_subnet.public[*].id
  ami_type        = "AL2023_x86_64_STANDARD"
  instance_types  = [var.node_instance_type]

  scaling_config {
    desired_size = var.node_desired_size
    min_size     = var.node_min_size
    max_size     = var.node_max_size
  }

  tags = {
    Name = "${var.cluster_name}-${var.node_group_name}"
  }
}

# ------------------------------------------------------------------
# NodePort access on the nodes
#
# EKS creates a "cluster" security group and attaches it to the nodes of the
# managed node group. Only the app (30000) and frontend (30001) NodePorts are opened.
# ------------------------------------------------------------------
resource "aws_vpc_security_group_ingress_rule" "node_ports" {
  for_each = { for p in var.exposed_node_ports : tostring(p) => p }

  security_group_id = aws_eks_cluster.this.vpc_config[0].cluster_security_group_id
  description       = "NodePort ${each.value}"
  ip_protocol       = "tcp"
  from_port         = each.value
  to_port           = each.value
  cidr_ipv4         = var.allowed_cidr
}
