import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildProjexWorkItemUrl,
  normalizeCustomFieldValues,
  parseDevopsResource,
  selectExactMemberMatch,
  selectExactProjectMatch,
  selectWorkItemType
} from '../index.mjs';

test('parseDevopsResource recognizes Projex workitem URLs under project and standalone routes', () => {
  const inProject = parseDevopsResource('https://devops.aliyun.com/projex/project/proj-alpha/req/wi-alpha');
  assert.equal(inProject.kind, 'projex-workitem');
  assert.equal(inProject.tool, 'get_work_item');
  assert.equal(inProject.projectId, 'proj-alpha');
  assert.deepEqual(inProject.args({ organizationId: 'org-alpha' }), {
    organizationId: 'org-alpha',
    workItemId: 'wi-alpha'
  });

  const standalone = parseDevopsResource('https://devops.aliyun.com/projex/workitem/wi-beta');
  assert.equal(standalone.kind, 'projex-workitem');
  assert.deepEqual(standalone.args({ organizationId: 'org-alpha' }), {
    organizationId: 'org-alpha',
    workItemId: 'wi-beta'
  });
});

test('selectWorkItemType supports selecting Technical Requirement by name instead of default Requirement', () => {
  const types = [
    { id: 'type-prod-req', name: '产品类需求', nameEn: 'Requirement', defaultType: true },
    { id: 'type-tech-req', name: '技术类需求', nameEn: 'Technical Requirement', defaultType: false }
  ];

  assert.equal(selectWorkItemType(types, { category: 'Req' }).id, 'type-prod-req');
  assert.equal(
    selectWorkItemType(types, { category: 'Req', workitemTypeName: '技术类需求' }).id,
    'type-tech-req'
  );
  assert.equal(
    selectWorkItemType(types, { category: 'Req', workitemTypeName: 'technical requirement' }).id,
    'type-tech-req'
  );
  assert.throws(
    () => selectWorkItemType(types, { category: 'Req', workitemTypeName: '不存在的需求类型' }),
    /可选类型/
  );
});

test('normalizeCustomFieldValues resolves display labels via field.id and fills required defaults', () => {
  const fieldConfigs = [
    { id: 'subject', name: '标题', type: 'NativeField', required: true, options: [] },
    { id: 'assignedTo', name: '负责人', type: 'NativeField', required: true, options: [] },
    {
      id: 'priority',
      identifier: null,
      name: '优先级',
      type: 'SystemCustomField',
      required: true,
      defaultValue: 'opt-medium',
      options: [
        { id: 'opt-urgent', value: '紧急', displayValue: '紧急', valueEn: 'Urgent' },
        { id: 'opt-high', value: '高', displayValue: '高', valueEn: 'High' },
        { id: 'opt-medium', value: '中', displayValue: '中', valueEn: 'Medium' }
      ]
    }
  ];

  // Auto-fills defaultValue when omitted
  assert.deepEqual(normalizeCustomFieldValues(undefined, fieldConfigs), {
    priority: 'opt-medium'
  });

  // Resolves human-readable option value or Chinese field name to option id
  assert.deepEqual(normalizeCustomFieldValues({ priority: '高' }, fieldConfigs), {
    priority: 'opt-high'
  });
  assert.deepEqual(normalizeCustomFieldValues({ 优先级: 'Urgent' }, fieldConfigs), {
    priority: 'opt-urgent'
  });

  // Preserves explicit option id
  assert.deepEqual(normalizeCustomFieldValues({ priority: 'opt-high' }, fieldConfigs), {
    priority: 'opt-high'
  });

  // Rejects invalid option label clearly
  assert.throws(
    () => normalizeCustomFieldValues({ priority: '超高' }, fieldConfigs),
    /可选值/
  );
});

test('selectExactProjectMatch and selectExactMemberMatch require unambiguous exact match', () => {
  const projects = [
    { id: 'proj-1', name: 'demo', customCode: 'DM' },
    { id: 'proj-2', name: 'demo_desktop', customCode: 'DMD' }
  ];
  assert.equal(selectExactProjectMatch(projects, 'demo').id, 'proj-1');
  assert.equal(selectExactProjectMatch(projects, 'DMD').id, 'proj-2');
  assert.equal(selectExactProjectMatch(projects, 'dem'), null);

  const members = [
    { userId: 'user-1', name: '张三', memberName: null, nickName: null }
  ];
  assert.equal(selectExactMemberMatch(members, '张三'), 'user-1');
  assert.throws(() => selectExactMemberMatch(members, '李四'), /未在当前组织中找到/);
});

test('buildProjexWorkItemUrl formats canonical workitem link', () => {
  assert.equal(
    buildProjexWorkItemUrl('proj-alpha', 'Req', 'wi-alpha'),
    'https://devops.aliyun.com/projex/project/proj-alpha/req/wi-alpha'
  );
});
