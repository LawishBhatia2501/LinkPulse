import { execFileSync } from 'node:child_process'
const owner = 'LawishBhatia2501'
const project = owner + '/LinkPulse'
const remote = 'https://github.com/' + project + '.git'
const description =
  'An advanced full-stack URL shortening and analytics platform featuring Redis caching, interactive dashboards, QR code generation, campaign management and secure REST APIs.'
const topics =
  'url-shortener mern-stack react typescript nodejs express mongodb redis analytics saas qr-code full-stack rest-api docker open-source'.split(
    ' ',
  )
function run(bin, ...args) {
  return execFileSync(bin, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()
}
const gh = (...args) => run('gh', ...args)
const git = (...args) => run('git', ...args)
function check(value, message) {
  if (!value) throw Error(message)
}
function publish() {
  check(gh('api', 'user', '--jq', '.login') === owner, 'Sign in to GitHub CLI as ' + owner)
  check(
    git('branch', '--show-current') === 'main' && !git('status', '--porcelain'),
    'Use a clean main branch',
  )
  if (!git('remote').split('\n').includes('origin')) git('remote', 'add', 'origin', remote)
  check(
    git('remote', 'get-url', 'origin') === remote &&
      git('remote', 'get-url', '--push', 'origin') === remote,
    'Unexpected origin',
  )
  let found
  try {
    found = execFileSync('gh', ['api', 'repos/' + project], { encoding: 'utf8', stdio: 'pipe' })
  } catch (error) {
    if (!error.stderr?.includes('HTTP 404')) throw error
    gh('repo', 'create', project, '--public', '--description', description)
    found = gh('api', 'repos/' + project)
  }
  const repo = JSON.parse(found)
  check(
    repo.full_name === project && !repo.private && repo.permissions.push,
    'Verify public repository ownership and write access',
  )
  const refs = git('ls-remote', '--heads', 'origin')
  if (refs) {
    check(
      repo.default_branch === 'main' && refs.includes('refs/heads/main'),
      'Remote has existing branches. Review manually.',
    )
    git('fetch', 'origin', 'main')
    git('merge-base', '--is-ancestor', 'FETCH_HEAD', 'HEAD')
  }
  git('push', '--set-upstream', 'origin', 'main')
  const hash = git('rev-parse', 'HEAD')
  check(git('ls-remote', 'origin', 'refs/heads/main').startsWith(hash), 'Remote verification failed')
  console.log('Verified ' + repo.html_url + ' at ' + hash)
  gh(
    'repo',
    'edit',
    project,
    '--default-branch',
    'main',
    '--description',
    description,
    '--add-topic',
    topics.join(','),
  )
  const tree = JSON.parse(gh('api', 'repos/' + project + '/git/trees/' + hash + '?recursive=1'))
  const files = new Set(tree.tree.map((f) => f.path))
  check(
    !tree.truncated &&
      git('ls-files')
        .split('\n')
        .every((f) => files.has(f)),
    'Check repository file list',
  )
  check(
    gh('api', '-H', 'Accept: application/vnd.github.html+json', 'repos/' + project + '/readme').includes(
      'LinkPulse',
    ),
    'Verify README rendering',
  )
  console.log(
    gh('run', 'list', '--repo', project, '--commit', hash, '--limit', '1') ||
      'No workflow run reported yet.',
  )
}
try {
  publish()
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
