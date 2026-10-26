output "cluster_name" {
  description = "EKS cluster name"
  value       = aws_eks_cluster.this.name
}

output "cluster_endpoint" {
  description = "Kubernetes API URL"
  value       = aws_eks_cluster.this.endpoint
}

output "cluster_version" {
  description = "Kubernetes version of the cluster"
  value       = aws_eks_cluster.this.version
}

output "region" {
  description = "AWS region"
  value       = var.aws_region
}

output "node_group_status" {
  description = "Node group status"
  value       = aws_eks_node_group.this.status
}

output "kubeconfig_command" {
  description = "Command to configure kubectl"
  value       = "aws eks update-kubeconfig --region ${var.aws_region} --name ${aws_eks_cluster.this.name}"
}

output "node_public_ips_command" {
  description = "Command to list the public IPs of the nodes (app on <ip>:30000, frontend on <ip>:30001)"
  value       = "aws ec2 describe-instances --region ${var.aws_region} --filters Name=tag:eks:nodegroup-name,Values=${var.node_group_name} Name=instance-state-name,Values=running --query Reservations[].Instances[].PublicIpAddress --output text"
}
