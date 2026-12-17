import { Bug } from 'lucide-react'
import { IssueList } from '../components/IssueList'
import { PageHeader } from '../components/ui'

export function IssuesPage() {
  return (
    <div className="animate-in">
      <PageHeader icon={<Bug className="size-5" />} title="Issues" sub="Erros agrupados de todos os projetos da organização" />
      <IssueList />
    </div>
  )
}
